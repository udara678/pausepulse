import {
  BillingCurrency,
  CheckoutPlan,
  SetupWorkspacePayload,
  SetupWorkspaceResponse,
  TeamConfigResponse,
  TeamSyncPayload,
  TeamSyncResponse,
  UserPlan,
  VerifiedEntitlement,
} from '../types';

const DEFAULT_API_BASE = import.meta.env.PROD ? 'https://api.pausepulse.app' : 'http://127.0.0.1:5000';
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || DEFAULT_API_BASE;
const DEVICE_ID_KEY = 'pausepulse_device_id_v1';
const LICENSE_KEY_FALLBACK = 'pausepulse_license';
const BROWSER_ENTITLEMENT_TOKEN_KEY = 'pausepulse_entitlement_token_session';
const LEGACY_INSECURE_PLAN_KEY = 'pausepulse_user_plan';

function getBrowserDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && /^[A-Za-z0-9_-]{16,128}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    const id = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return 'browser-ephemeral-device-000000';
  }
}

export function normalizePlanValue(raw?: string | null): UserPlan {
  const val = (raw || '').trim().toLowerCase();
  if (val === 'team' || val === 'team_monthly' || val === 'team_yearly' || val === 'enterprise') {
    return 'team';
  }
  if (val === 'pro' || val === 'monthly' || val === 'yearly' || val === 'pro_monthly' || val === 'pro_yearly') {
    return 'pro';
  }
  return 'trial';
}

export function clearLegacyInsecurePlanStorage(): void {
  try {
    localStorage.removeItem(LEGACY_INSECURE_PLAN_KEY);
  } catch {
    // Ignore storage errors
  }
}

async function verifyKeyInBrowser(key: string): Promise<VerifiedEntitlement> {
  const deviceId = getBrowserDeviceId();
  const normalizedKey = key.trim().toUpperCase();

  try {
    const res = await fetch(`${API_BASE}/api/v1/license/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: normalizedKey,
        deviceId,
        deviceName: 'Web Browser',
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (res.ok && data.activated && typeof data.entitlementToken === 'string') {
      try {
        localStorage.setItem(LICENSE_KEY_FALLBACK, normalizedKey);
        sessionStorage.setItem(BROWSER_ENTITLEMENT_TOKEN_KEY, data.entitlementToken);
      } catch {}
      return {
        plan: normalizePlanValue(data.plan),
        status: 'active',
        email: data.email,
        keyPrefix: normalizedKey.slice(0, 7),
        expiresAt: data.expiresAt || null,
        offlineGrace: false,
        deviceId,
        maxDevices: data.maxDevices,
        activeDevices: data.activeDevices,
      };
    }

    if (res.status === 403 || res.status === 404) {
      try {
        if (localStorage.getItem(LICENSE_KEY_FALLBACK) === normalizedKey) {
          localStorage.removeItem(LICENSE_KEY_FALLBACK);
        }
        sessionStorage.removeItem(BROWSER_ENTITLEMENT_TOKEN_KEY);
      } catch {}
      return {
        plan: 'trial',
        status: data.revoked ? 'revoked' : data.expired ? 'expired' : 'trial',
        deviceId,
        error: data.error || 'License could not be verified.',
      };
    }

    return {
      plan: 'trial',
      status: 'trial',
      deviceId,
      error: data.error || 'Unable to verify license right now.',
    };
  } catch {
    return {
      plan: 'trial',
      status: 'trial',
      deviceId,
      error: 'Cannot connect to license server. Check your internet connection.',
    };
  }
}

export async function getEntitlement(): Promise<VerifiedEntitlement> {
  clearLegacyInsecurePlanStorage();

  if (typeof window !== 'undefined' && window.electronAPI?.getEntitlement) {
    return window.electronAPI.getEntitlement();
  }

  const deviceId = getBrowserDeviceId();
  let savedKey: string | null = null;
  try {
    savedKey = localStorage.getItem(LICENSE_KEY_FALLBACK);
  } catch {}

  if (!savedKey) {
    return { plan: 'trial', status: 'trial', deviceId };
  }

  return verifyKeyInBrowser(savedKey);
}

export async function refreshEntitlement(): Promise<VerifiedEntitlement> {
  if (typeof window !== 'undefined' && window.electronAPI?.refreshEntitlement) {
    return window.electronAPI.refreshEntitlement();
  }
  return getEntitlement();
}

export async function activateLicense(key: string): Promise<VerifiedEntitlement> {
  const trimmed = key.trim().toUpperCase();
  if (!trimmed || trimmed.length < 10) {
    return {
      plan: 'trial',
      status: 'trial',
      deviceId: getBrowserDeviceId(),
      error: 'Please enter a valid license key (e.g. PP-XXXXXXXXXXXXXXXX).',
    };
  }

  if (typeof window !== 'undefined' && window.electronAPI?.activateLicense) {
    return window.electronAPI.activateLicense(trimmed);
  }

  return verifyKeyInBrowser(trimmed);
}

export async function deactivateLicense(): Promise<VerifiedEntitlement> {
  if (typeof window !== 'undefined' && window.electronAPI?.deactivateLicense) {
    return window.electronAPI.deactivateLicense();
  }

  const deviceId = getBrowserDeviceId();
  let savedKey: string | null = null;
  try {
    savedKey = localStorage.getItem(LICENSE_KEY_FALLBACK);
    localStorage.removeItem(LICENSE_KEY_FALLBACK);
    sessionStorage.removeItem(BROWSER_ENTITLEMENT_TOKEN_KEY);
  } catch {}

  if (savedKey) {
    try {
      await fetch(`${API_BASE}/api/v1/license/deactivate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: savedKey, deviceId }),
      });
    } catch {}
  }

  return { plan: 'trial', status: 'trial', deviceId };
}

const BILLING_CURRENCY_KEY = 'pausepulse_billing_currency';

const EUROZONE_TIMEZONES = new Set([
  'Europe/Amsterdam',
  'Europe/Athens',
  'Europe/Berlin',
  'Europe/Bratislava',
  'Europe/Brussels',
  'Europe/Dublin',
  'Europe/Helsinki',
  'Europe/Lisbon',
  'Europe/Ljubljana',
  'Europe/Luxembourg',
  'Europe/Madrid',
  'Europe/Malta',
  'Europe/Nicosia',
  'Europe/Paris',
  'Europe/Riga',
  'Europe/Rome',
  'Europe/Tallinn',
  'Europe/Vienna',
  'Europe/Vilnius',
  'Europe/Zagreb',
  'Atlantic/Canary',
  'Atlantic/Madeira',
  'Atlantic/Azores',
]);

export function getInitialBillingCurrency(): BillingCurrency {
  try {
    const saved = localStorage.getItem(BILLING_CURRENCY_KEY);
    if (saved === 'USD' || saved === 'EUR') return saved;
  } catch {}
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && EUROZONE_TIMEZONES.has(tz)) return 'EUR';
  } catch {}
  return 'USD';
}

export function saveBillingCurrency(currency: BillingCurrency): void {
  try {
    localStorage.setItem(BILLING_CURRENCY_KEY, currency);
  } catch {}
}

export async function startCheckout(
  plan: CheckoutPlan,
  seats?: number,
  currency: BillingCurrency = 'USD'
): Promise<{ ok: boolean; error?: string }> {
  const isTeam = plan === 'team_monthly' || plan === 'team_yearly';
  const safeSeats = isTeam ? Math.max(5, Math.min(500, Math.round(seats || 5))) : undefined;
  const safeCurrency: BillingCurrency = currency === 'EUR' ? 'EUR' : 'USD';

  if (typeof window !== 'undefined' && window.electronAPI?.startCheckout) {
    return window.electronAPI.startCheckout(plan, safeSeats, safeCurrency);
  }

  try {
    const res = await fetch(`${API_BASE}/api/v1/billing/create-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        safeSeats
          ? { plan, seats: safeSeats, currency: safeCurrency }
          : { plan, currency: safeCurrency }
      ),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && typeof data.url === 'string' && /^https:\/\//i.test(data.url)) {
      window.open(data.url, '_blank', 'noopener,noreferrer');
      return { ok: true };
    }
    return {
      ok: false,
      error: data.error || 'Online checkout is not configured on the billing server yet.',
    };
  } catch {
    return {
      ok: false,
      error: 'Cannot connect to billing server. Check your internet connection.',
    };
  }
}

// ─── Multi-PC Team Sync Helpers ──────────────────────────────────────────────

function getBrowserTeamToken(): string | null {
  try {
    return sessionStorage.getItem(BROWSER_ENTITLEMENT_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function getTeamConfig(): Promise<TeamConfigResponse> {
  if (typeof window !== 'undefined' && window.electronAPI?.getTeamConfig) {
    return window.electronAPI.getTeamConfig();
  }

  const token = getBrowserTeamToken();
  if (!token) return { ok: false, error: 'Active Team license required.' };

  try {
    const res = await fetch(`${API_BASE}/api/v1/team/config`, {
      headers: { 'X-Entitlement-Token': token },
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, ...data };
    if (res.status === 403 && data.seatRemoved) {
      try {
        localStorage.removeItem(LICENSE_KEY_FALLBACK);
        sessionStorage.removeItem(BROWSER_ENTITLEMENT_TOKEN_KEY);
      } catch {}
      return { ok: false, seatRemoved: true, error: data.error };
    }
    return { ok: false, error: data.error || 'Could not load team configuration.' };
  } catch {
    return { ok: false, error: 'Cannot connect to team sync server.' };
  }
}

export async function syncTeamMetrics(payload: TeamSyncPayload): Promise<TeamSyncResponse> {
  if (typeof window !== 'undefined' && window.electronAPI?.syncTeamMetrics) {
    return window.electronAPI.syncTeamMetrics(payload);
  }

  const token = getBrowserTeamToken();
  if (!token) return { ok: false, error: 'Active Team license required.' };

  try {
    const res = await fetch(`${API_BASE}/api/v1/team/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Entitlement-Token': token,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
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
      try {
        localStorage.removeItem(LICENSE_KEY_FALLBACK);
        sessionStorage.removeItem(BROWSER_ENTITLEMENT_TOKEN_KEY);
      } catch {}
      return { ok: false, seatRemoved: true, error: data.error };
    }
    return { ok: false, error: data.error || 'Failed to sync team metrics.' };
  } catch {
    return { ok: false, error: 'Offline — team sync will retry later.' };
  }
}

export async function setupTeamWorkspace(payload: SetupWorkspacePayload): Promise<SetupWorkspaceResponse> {
  if (typeof window !== 'undefined' && window.electronAPI?.setupTeamWorkspace) {
    return window.electronAPI.setupTeamWorkspace(payload);
  }

  const token = getBrowserTeamToken();
  if (!token) return { ok: false, error: 'Active Team license required.' };

  try {
    const res = await fetch(`${API_BASE}/api/v1/team/setup-workspace`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Entitlement-Token': token,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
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
