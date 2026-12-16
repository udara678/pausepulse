import crypto from 'crypto';
import { env } from '../config/env';

export type NormalizedPlan = 'trial' | 'pro' | 'team';

export interface EntitlementPayload {
  sub: string;               // LicenseKey ID
  plan: NormalizedPlan;      // Normalized frontend plan: 'pro' | 'team'
  rawPlan: string;           // Billing tier: 'monthly' | 'yearly' | 'team'
  email: string;
  deviceId: string;
  keyPrefix: string;
  iat: number;               // Issued-at (Unix seconds)
  exp: number;               // Short-lived offline grace expiry (Unix seconds)
  licenseExpiresAt: number | null; // Subscription expiry (Unix seconds or null)
}

/**
 * Maps billing SKU/plan names ('monthly', 'yearly', 'pro', 'team')
 * to the canonical frontend entitlement tier ('trial' | 'pro' | 'team').
 */
export function normalizePlan(rawPlan?: string | null): NormalizedPlan {
  const value = (rawPlan || '').trim().toLowerCase();
  if (value === 'team' || value === 'enterprise') return 'team';
  if (value === 'pro' || value === 'monthly' || value === 'yearly') return 'pro';
  return 'trial';
}

function loadPrivateSigningKey(): crypto.KeyObject {
  const configured = env.LICENSE_SIGNING_PRIVATE_KEY?.trim();

  if (configured) {
    if (configured.includes('BEGIN PRIVATE KEY')) {
      return crypto.createPrivateKey(configured.replace(/\\n/g, '\n'));
    }
    return crypto.createPrivateKey({
      key: Buffer.from(configured, 'base64'),
      format: 'der',
      type: 'pkcs8',
    });
  }

  if (env.NODE_ENV === 'production') {
    throw new Error('FATAL: LICENSE_SIGNING_PRIVATE_KEY is required in production.');
  }

  // Deterministic development-only Ed25519 key (never used in production)
  const devSeed = crypto.createHash('sha256').update('pausepulse-dev-ed25519-only').digest();
  const pkcs8Prefix = Buffer.from('302e020100300506032b657004220420', 'hex');
  return crypto.createPrivateKey({
    key: Buffer.concat([pkcs8Prefix, devSeed]),
    format: 'der',
    type: 'pkcs8',
  });
}

let cachedPrivateKey: crypto.KeyObject | null = null;
function getPrivateSigningKey(): crypto.KeyObject {
  if (!cachedPrivateKey) {
    cachedPrivateKey = loadPrivateSigningKey();
  }
  return cachedPrivateKey;
}

function toBase64Url(input: Buffer | string): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

const OFFLINE_GRACE_SECONDS = 72 * 60 * 60; // 72-hour short-lived signed offline grace window

/**
 * Signs a short-lived EdDSA (Ed25519) JWT entitlement token bound to a specific deviceId.
 * Clients hold only the public key and cannot forge or modify plan/expiry claims.
 */
export function signEntitlementToken(params: {
  licenseId: string;
  rawPlan: string;
  email: string;
  deviceId: string;
  licenseKey: string;
  expiresAt: Date | null;
}): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const licenseExpSec = params.expiresAt ? Math.floor(params.expiresAt.getTime() / 1000) : null;
  const maxGraceExp = nowSec + OFFLINE_GRACE_SECONDS;
  const tokenExp = licenseExpSec ? Math.min(maxGraceExp, licenseExpSec) : maxGraceExp;

  const header = { alg: 'EdDSA', typ: 'JWT' };
  const payload: EntitlementPayload = {
    sub: params.licenseId,
    plan: normalizePlan(params.rawPlan),
    rawPlan: params.rawPlan,
    email: params.email,
    deviceId: params.deviceId,
    keyPrefix: params.licenseKey.slice(0, 7),
    iat: nowSec,
    exp: Math.max(nowSec + 60, tokenExp),
    licenseExpiresAt: licenseExpSec,
  };

  const signingInput = `${toBase64Url(JSON.stringify(header))}.${toBase64Url(JSON.stringify(payload))}`;
  const signature = crypto.sign(null, Buffer.from(signingInput, 'utf8'), getPrivateSigningKey());

  return `${signingInput}.${toBase64Url(signature)}`;
}
