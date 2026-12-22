import crypto from 'crypto';
import type { Request } from 'express';
import rateLimit from 'express-rate-limit';

function hashKey(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24);
}

function getClientIp(req: Request): string {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function getEntitlementKey(req: Request): string | null {
  const token = req.headers['x-entitlement-token'];
  if (typeof token === 'string' && token.trim().length > 20) {
    return `tok:${hashKey(token.trim())}`;
  }
  return null;
}

// Global API rate limiter: 300 requests per 15 minutes per device token (or per IP)
// Keying by entitlement token prevents large Team offices behind 1 NAT Wi-Fi IP from throttling each other.
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getEntitlementKey(req) || `ip:${getClientIp(req)}`,
  validate: { keyGeneratorIpFallback: false },
  message: {
    error: 'Too many requests, please try again after 15 minutes.',
    code: 'RATE_LIMIT_EXCEEDED',
  },
});

// Strict Auth rate limiter: 5 attempts per 15 minutes per IP (Brute-force protection)
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  message: {
    error: 'Too many login/registration attempts. Account access throttled for 15 minutes.',
    code: 'AUTH_RATE_LIMIT_EXCEEDED',
  },
});

// License verification limiter: 25 requests per 10 minutes per IP+deviceId (Anti-key-enumeration + Office NAT safe)
export const licenseLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const ip = getClientIp(req);
    const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim() : '';
    if (deviceId.length >= 16 && deviceId.length <= 128) {
      return `lic:${ip}:${hashKey(deviceId)}`;
    }
    return `lic:${ip}`;
  },
  validate: { keyGeneratorIpFallback: false },
  message: {
    error: 'Too many license verification requests. Please try again later.',
    code: 'LICENSE_RATE_LIMIT_EXCEEDED',
  },
});

// Checkout creation limiter: 10 sessions per 15 minutes per IP
export const checkoutLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many checkout requests. Please wait a few moments before trying again.',
    code: 'CHECKOUT_RATE_LIMIT_EXCEEDED',
  },
});

// Sync activity limiter: 60 sync operations per 15 minutes per PC token (Office NAT safe for 500+ PCs)
export const syncLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getEntitlementKey(req) || `sync:${getClientIp(req)}`,
  validate: { keyGeneratorIpFallback: false },
  message: {
    error: 'Sync rate limit exceeded. Sync will resume shortly.',
    code: 'SYNC_RATE_LIMIT_EXCEEDED',
  },
});
