import { app, safeStorage, shell } from 'electron';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

export type VerifiedPlan = 'trial' | 'pro' | 'team';

export interface EntitlementState {
  plan: VerifiedPlan;
  status: 'active' | 'trial' | 'expired' | 'revoked';
  email?: string;
  keyPrefix?: string;
  expiresAt?: string | null;
  offlineGrace?: boolean;
  deviceId: string;
  maxDevices?: number;
  activeDevices?: number;
  error?: string;
}

interface StoredEntitlementRecord {
  deviceSalt: string;
  licenseKey?: string;
  entitlementToken?: string;
  lastKnownTimeMs: number;
  maxDevices?: number;
  activeDevices?: number;
}

interface SignedEntitlementPayload {
  sub: string;
  plan: VerifiedPlan;
  rawPlan: string;
  email: string;
  deviceId: string;
  keyPrefix: string;
  iat: number;
  exp: number;
  licenseExpiresAt: number | null;
}

// Development-only Ed25519 public key (SPKI DER base64). Never trusted in packaged builds.
const DEV_PUBLIC_KEY_SPKI_B64 = 'MCowBQYDK2VwAyEA0yNi8APFwyTtPN+GfWgvDuVC50bkhhr8krMoRqgwDw8=';

// Production Ed25519 public key (SPKI DER base64 — safe to ship in client; private signing key lives ONLY on the backend).
const PRODUCTION_PUBLIC_KEY_SPKI_B64 = 'MCowBQYDK2VwAyEA03pYD8BaDH87Ng84Hsa9WgDLhbj721WvP7ztskrffqo=';
const PRODUCTION_API_URL = 'https://api.pausepulse.app';

const CLOCK_ROLLBACK_TOLERANCE_MS = 5 * 60 * 1000; // 5 minutes tolerance for NTP drift

function isDevMode(): boolean {
  return !app.isPackaged && process.env.NODE_ENV !== 'production';
}

function getApiBaseUrl(): string {
  const configured = process.env.PAUSEPULSE_API_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  return isDevMode() ? 'http://127.0.0.1:5000' : PRODUCTION_API_URL;
}

function getStorePath(): string {
  return path.join(app.getPath('userData'), 'entitlement.dat');
}

function loadPublicKey(): crypto.KeyObject | null {
  const configured = process.env.PAUSEPULSE_LICENSE_PUBLIC_KEY?.trim();
  const keyStr = configured || (isDevMode() ? DEV_PUBLIC_KEY_SPKI_B64 : PRODUCTION_PUBLIC_KEY_SPKI_B64);
  if (!keyStr) {
    return null; // Fail closed in packaged production if public key is unconfigured
  }
  try {
    if (keyStr.includes('BEGIN PUBLIC KEY')) {
      return crypto.createPublicKey(keyStr.replace(/\\n/g, '\n'));
    }
    return crypto.createPublicKey({
      key: Buffer.from(keyStr, 'base64'),
      format: 'der',
      type: 'spki',
    });
  } catch {
    return null;
  }
}

function fromBase64Url(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

function verifySignedToken(token: string, expectedDeviceId: string): SignedEntitlementPayload | null {
  const publicKey = loadPublicKey();
  if (!publicKey) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  try {
    const header = JSON.parse(fromBase64Url(headerB64).toString('utf8'));
    if (header?.alg !== 'EdDSA') return null;

    const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
    const signature = fromBase64Url(sigB64);

    const isValid = crypto.verify(null, signingInput, publicKey, signature);
    if (!isValid) return null;

    const payload = JSON.parse(fromBase64Url(payloadB64).toString('utf8')) as SignedEntitlementPayload;
    if (!payload || payload.deviceId !== expectedDeviceId) return null;
    if (payload.plan !== 'pro' && payload.plan !== 'team' && payload.plan !== 'trial') return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.licenseExpiresAt === 'number' && payload.licenseExpiresAt <= nowSec) return null;

    return payload;
  } catch {
    return null;
  }
}

function readStore(): StoredEntitlementRecord {
  const storePath = getStorePath();
  try {
    if (fs.existsSync(storePath)) {
      const raw = fs.readFileSync(storePath);
      let jsonStr: string;
      if (safeStorage.isEncryptionAvailable()) {
        jsonStr = safeStorage.decryptString(raw);
      } else {
        jsonStr = raw.toString('utf8');
      }
      const parsed = JSON.parse(jsonStr) as StoredEntitlementRecord;
      if (parsed && typeof parsed.deviceSalt === 'string' && parsed.deviceSalt.length >= 16) {
        return {
          ...parsed,
          lastKnownTimeMs: typeof parsed.lastKnownTimeMs === 'number' ? parsed.lastKnownTimeMs : Date.now(),
        };
      }
    }
  } catch {
    // Corrupted or tampered store — re-initialize cleanly with trial access
  }

  const fresh: StoredEntitlementRecord = {
    deviceSalt: crypto.randomBytes(24).toString('hex'),
    lastKnownTimeMs: Date.now(),
  };
  writeStore(fresh);
  return fresh;
}

function writeStore(record: StoredEntitlementRecord): void {
  const storePath = getStorePath();
  try {
    const next: StoredEntitlementRecord = {
      ...record,
      lastKnownTimeMs: Math.max(record.lastKnownTimeMs || 0, Date.now()),
    };
    const serialized = JSON.stringify(next);
    const data = safeStorage.isEncryptionAvailable()
      ? safeStorage.encryptString(serialized)
      : Buffer.from(serialized, 'utf8');
    fs.mkdirSync(path.dirname(storePath), { recursive: true });
    fs.writeFileSync(storePath, data, { mode: 0o600 });
  } catch (err) {
    console.error('[Entitlement Store Write Error]:', err);
  }
}

function computeDeviceId(salt: string): string {
  const username = (() => {
    try {
      return os.userInfo().username;
    } catch {
      return 'unknown';
    }
  })();
  const fingerprint = `${os.hostname()}|${os.platform()}|${os.arch()}|${username}|${salt}`;
  return crypto.createHash('sha256').update(fingerprint).digest('hex');
}

function buildTrialState(deviceId: string, status: 'trial' | 'expired' | 'revoked' = 'trial', error?: string): EntitlementState {
  return {
    plan: 'trial',
    status,
    deviceId,
    error,
  };
}

/**
 * Verifies a license key against the backend server and validates the returned
 * Ed25519-signed entitlement token before persisting anything locally.
 */
async function verifyKeyWithServer(key: string, store: StoredEntitlementRecord, deviceId: string): Promise<EntitlementState> {
  const normalizedKey = key.trim().toUpperCase();
  const apiUrl = `${getApiBaseUrl()}/api/v1/license/verify`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: normalizedKey,
        deviceId,
        deviceName: os.hostname().slice(0, 80),
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data: any = await res.json().catch(() => ({}));

    if (res.ok && data.activated && typeof data.entitlementToken === 'string') {
      const verified = verifySignedToken(data.entitlementToken, deviceId);
      if (!verified) {
        return buildTrialState(deviceId, 'trial', 'Server entitlement signature verification failed.');
      }

      writeStore({
        ...store,
        licenseKey: normalizedKey,
        entitlementToken: data.entitlementToken,
        lastKnownTimeMs: Date.now(),
        maxDevices: typeof data.maxDevices === 'number' ? data.maxDevices : undefined,
        activeDevices: typeof data.activeDevices === 'number' ? data.activeDevices : undefined,
      });

      return {
        plan: verified.plan,
        status: 'active',
        email: verified.email,
        keyPrefix: verified.keyPrefix,
        expiresAt: verified.licenseExpiresAt ? new Date(verified.licenseExpiresAt * 1000).toISOString() : null,
        offlineGrace: false,
        deviceId,
        maxDevices: data.maxDevices,
        activeDevices: data.activeDevices,
      };
    }

    // Definitive server denial (invalid, revoked, expired, or device limit reached)
    if (res.status === 403 || res.status === 404) {
      const isRevoked = Boolean(data.revoked);
      const isExpired = Boolean(data.expired);
      if (store.licenseKey === normalizedKey) {
        writeStore({
          deviceSalt: store.deviceSalt,
          lastKnownTimeMs: Math.max(store.lastKnownTimeMs, Date.now()),
        });
      }
      return buildTrialState(
        deviceId,
        isRevoked ? 'revoked' : isExpired ? 'expired' : 'trial',
        data.error || 'License could not be verified.'
      );
    }

    return buildTrialState(deviceId, 'trial', data.error || 'Verification server returned an error.');
  } catch {
    // Network / server unreachable — allow offline grace ONLY if cached Ed25519 token is valid
    // and system clock has not been rolled backward.
    if (store.licenseKey === normalizedKey && store.entitlementToken) {
      const clockRolledBack = Date.now() + CLOCK_ROLLBACK_TOLERANCE_MS < store.lastKnownTimeMs;
      if (!clockRolledBack) {
        const verified = verifySignedToken(store.entitlementToken, deviceId);
        if (verified) {
          writeStore({ ...store, lastKnownTimeMs: Math.max(store.lastKnownTimeMs, Date.now()) });
          return {
            plan: verified.plan,
            status: 'active',
            email: verified.email,
            keyPrefix: verified.keyPrefix,
            expiresAt: verified.licenseExpiresAt ? new Date(verified.licenseExpiresAt * 1000).toISOString() : null,
            offlineGrace: true,
            deviceId,
            maxDevices: store.maxDevices,
            activeDevices: store.activeDevices,
          };
        }
      }
    }

    return buildTrialState(
      deviceId,
      'trial',
      'Cannot connect to license server. Connect to the internet to verify your license.'
    );
  }
}

export async function getVerifiedEntitlement(forceRefresh = false): Promise<EntitlementState> {
  const store = readStore();
  const deviceId = computeDeviceId(store.deviceSalt);

  if (!store.licenseKey) {
    return buildTrialState(deviceId, 'trial');
  }

  // Always check clock monotonicity before trusting cached offline token
  const clockRolledBack = Date.now() + CLOCK_ROLLBACK_TOLERANCE_MS < store.lastKnownTimeMs;
  if (!forceRefresh && !clockRolledBack && store.entitlementToken) {
    const cached = verifySignedToken(store.entitlementToken, deviceId);
    // Re-verify online if token is older than 6 hours or invalid
    const nowSec = Math.floor(Date.now() / 1000);
    if (cached && nowSec - cached.iat < 6 * 60 * 60) {
      writeStore({ ...store, lastKnownTimeMs: Math.max(store.lastKnownTimeMs, Date.now()) });
      return {
        plan: cached.plan,
        status: 'active',
        email: cached.email,
        keyPrefix: cached.keyPrefix,
        expiresAt: cached.licenseExpiresAt ? new Date(cached.licenseExpiresAt * 1000).toISOString() : null,
        offlineGrace: false,
        deviceId,
        maxDevices: store.maxDevices,
        activeDevices: store.activeDevices,
      };
    }
  }

  return verifyKeyWithServer(store.licenseKey, store, deviceId);
}

export async function activateLicenseKey(key: string): Promise<EntitlementState> {
  const store = readStore();
  const deviceId = computeDeviceId(store.deviceSalt);
  const trimmed = (key || '').trim().toUpperCase();
  if (!trimmed || trimmed.length < 10) {
    return buildTrialState(deviceId, 'trial', 'Please enter a valid license key.');
  }
  return verifyKeyWithServer(trimmed, store, deviceId);
}

export async function deactivateCurrentLicense(): Promise<EntitlementState> {
  const store = readStore();
  const deviceId = computeDeviceId(store.deviceSalt);

  if (store.licenseKey) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      await fetch(`${getApiBaseUrl()}/api/v1/license/deactivate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: store.licenseKey, deviceId }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
    } catch {
      // Clear local license even if offline
    }
  }

  writeStore({
    deviceSalt: store.deviceSalt,
    lastKnownTimeMs: Math.max(store.lastKnownTimeMs, Date.now()),
  });

  return buildTrialState(deviceId, 'trial');
}

export type CheckoutPlanId =
  | 'pro_monthly'
  | 'pro_yearly'
  | 'team_monthly'
  | 'team_yearly'
  | 'monthly'
  | 'yearly'
  | 'team';

export type CheckoutCurrency = 'USD' | 'EUR';

export interface TeamSyncPayload {
  date: string;
  activeMinutes: number;
  breaksCompleted: number;
  waterIntakeMl: number;
  pointsEarned: number;
}

export interface TeamRewardRecord {
  id: string;
  title: string;
  description?: string;
  pointsRequired: number;
  type: string;
}

export interface TeamConfigResult {
  ok: boolean;
  companyName?: string | null;
  hasWorkspace?: boolean;
  hasAdminAccount?: boolean;
  eapHelplineUrl?: string;
  seatCount?: number;
  activeSeats?: number;
  rewardsActive?: TeamRewardRecord[];
  seatRemoved?: boolean;
  error?: string;
}

export interface TeamSyncResult {
  ok: boolean;
  syncedAt?: string;
  companyName?: string | null;
  eapHelplineUrl?: string;
  rewardsActive?: TeamRewardRecord[];
  seatRemoved?: boolean;
  error?: string;
}

export interface SetupWorkspacePayload {
  companyName: string;
  adminName: string;
  email: string;
  password: string;
}

export interface SetupWorkspaceResult {
  ok: boolean;
  token?: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: 'EMPLOYEE' | 'HR_ADMIN' | 'SUPER_ADMIN';
    companyId?: string | null;
  };
  company?: {
    id: string;
    name: string;
    seatCount: number;
  };
  error?: string;
}

export async function startStripeCheckout(
  plan: CheckoutPlanId,
  seats?: number,
  currency: CheckoutCurrency = 'USD'
): Promise<{ ok: boolean; error?: string }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const isTeam = plan === 'team' || plan === 'team_monthly' || plan === 'team_yearly';
    const safeCurrency: CheckoutCurrency = currency === 'EUR' ? 'EUR' : 'USD';
    const body = isTeam
      ? { plan, seats: Math.max(5, Math.min(500, Math.round(seats || 5))), currency: safeCurrency }
      : { plan, currency: safeCurrency };
    const res = await fetch(`${getApiBaseUrl()}/api/v1/billing/create-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data: any = await res.json().catch(() => ({}));
    if (res.ok && typeof data.url === 'string' && /^https:\/\//i.test(data.url)) {
      await shell.openExternal(data.url);
      return { ok: true };
    }

    return { ok: false, error: data.error || 'Checkout is currently unavailable. Please configure billing on the server.' };
  } catch {
    return { ok: false, error: 'Cannot connect to billing server. Check your internet connection.' };
  }
}

async function getValidTeamToken(): Promise<{ token: string; store: StoredEntitlementRecord } | null> {
  const store = readStore();
  if (!store.entitlementToken) return null;
  const deviceId = computeDeviceId(store.deviceSalt);
  const verified = verifySignedToken(store.entitlementToken, deviceId);
  if (verified && verified.plan === 'team') {
    return { token: store.entitlementToken, store };
  }
  if (store.licenseKey) {
    const refreshed = await verifyKeyWithServer(store.licenseKey, store, deviceId);
    if (refreshed.status === 'active' && refreshed.plan === 'team') {
      const updatedStore = readStore();
      if (updatedStore.entitlementToken) {
        return { token: updatedStore.entitlementToken, store: updatedStore };
      }
    }
  }
  return null;
}

export async function fetchTeamConfig(): Promise<TeamConfigResult> {
  const auth = await getValidTeamToken();
  if (!auth) {
    return { ok: false, error: 'Active Team license required.' };
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${getApiBaseUrl()}/api/v1/team/config`, {
      headers: { 'X-Entitlement-Token': auth.token },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const data: any = await res.json().catch(() => ({}));
    if (res.ok) {
      return { ok: true, ...data };
    }
    if (res.status === 403 && data.seatRemoved) {
      writeStore({
        deviceSalt: auth.store.deviceSalt,
        lastKnownTimeMs: Math.max(auth.store.lastKnownTimeMs, Date.now()),
      });
      return { ok: false, seatRemoved: true, error: data.error };
    }
    return { ok: false, error: data.error || 'Could not load team config.' };
  } catch {
    return { ok: false, error: 'Cannot connect to team sync server.' };
  }
}

export async function syncTeamDailyMetrics(payload: TeamSyncPayload): Promise<TeamSyncResult> {
  const auth = await getValidTeamToken();
  if (!auth) {
    return { ok: false, error: 'Active Team license required.' };
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${getApiBaseUrl()}/api/v1/team/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Entitlement-Token': auth.token,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const data: any = await res.json().catch(() => ({}));
    if (res.ok && data.synced) {
      return {
        ok: true,
        syncedAt: data.syncedAt,
        companyName: data.companyName,
        eapHelplineUrl: data.eapHelplineUrl,
        rewardsActive: data.rewardsActive,
      };
    }
    if (res.status === 403 && data.seatRemoved) {
      writeStore({
        deviceSalt: auth.store.deviceSalt,
        lastKnownTimeMs: Math.max(auth.store.lastKnownTimeMs, Date.now()),
      });
      return { ok: false, seatRemoved: true, error: data.error };
    }
    return { ok: false, error: data.error || 'Failed to sync team stats.' };
  } catch {
    return { ok: false, error: 'Offline — team sync will retry later.' };
  }
}

export async function setupTeamWorkspace(payload: SetupWorkspacePayload): Promise<SetupWorkspaceResult> {
  const auth = await getValidTeamToken();
  if (!auth) {
    return { ok: false, error: 'Active Team license required to create a workspace.' };
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${getApiBaseUrl()}/api/v1/team/setup-workspace`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Entitlement-Token': auth.token,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const data: any = await res.json().catch(() => ({}));
    if (res.ok && data.token && data.user) {
      return {
        ok: true,
        token: data.token,
        user: data.user,
        company: data.company,
      };
    }
    return { ok: false, error: data.error || 'Failed to create company workspace.' };
  } catch {
    return { ok: false, error: 'Cannot reach server to create company workspace.' };
  }
}
