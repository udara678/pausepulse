import { UserPlan, VerifiedEntitlement } from '../types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || 'http://127.0.0.1:5000';
const DEVICE_ID_KEY = 'pausepulse_device_id_v1';
const LICENSE_KEY_FALLBACK = 'pausepulse_license';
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
  if (val === 'team' || val === 'enterprise') return 'team';
  if (val === 'pro' || val === 'monthly' || val === 'yearly') return 'pro';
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

/**
 * Fetches the current verified entitlement.
 * - In Electron: verified in main process with Ed25519 + safeStorage.
 * - In Browser: re-verifies any stored key live against the backend API.
 * Never trusts an unsigned plan string from localStorage.
 */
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

export async function startCheckout(plan: 'monthly' | 'yearly' | 'team'): Promise<{ ok: boolean; error?: string }> {
  if (typeof window !== 'undefined' && window.electronAPI?.startCheckout) {
    return window.electronAPI.startCheckout(plan);
  }

  try {
    const res = await fetch(`${API_BASE}/api/stripe/create-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan }),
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
