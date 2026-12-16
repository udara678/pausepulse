import express from 'express';
import { prisma } from '../lib/prisma';
import { normalizePlan, signEntitlementToken } from '../lib/entitlement';
import { licenseLimiter } from '../middleware/rateLimiter';
import {
  validateBody,
  VerifyLicenseDTOSchema,
  DeactivateLicenseDTOSchema,
} from '../middleware/validate';

const router = express.Router();

router.use(licenseLimiter);

// ─── POST /api/v1/license/verify ───────────────────────────────────────────
// Called by Electron main process / desktop app on launch and activation.
// Enforces revocation, expiration, and per-license device/seat activation limits,
// and returns a short-lived Ed25519-signed entitlement token bound to deviceId.
router.post(
  '/verify',
  validateBody(VerifyLicenseDTOSchema),
  async (req, res): Promise<void> => {
    try {
      const { key, deviceId, deviceName } = req.body as {
        key: string;
        deviceId: string;
        deviceName?: string;
      };

      const normalizedKey = key.toUpperCase();

      const license = await prisma.licenseKey.findUnique({
        where: { key: normalizedKey },
        include: {
          activations: {
            select: { id: true, deviceId: true },
          },
        },
      });

      if (!license) {
        res.status(404).json({ activated: false, error: 'Invalid license key.' });
        return;
      }

      if (license.revokedAt) {
        res.status(403).json({
          activated: false,
          revoked: true,
          error: 'This license has been cancelled or revoked.',
        });
        return;
      }

      if (license.expiresAt && license.expiresAt < new Date()) {
        res.status(403).json({
          activated: false,
          expired: true,
          error: 'This license has expired. Please renew your subscription.',
        });
        return;
      }

      // Enforce per-license device / seat limit
      const existingActivation = license.activations.find((a) => a.deviceId === deviceId);
      const maxDevices = Math.max(1, license.maxDevices || (normalizePlan(license.plan) === 'team' ? 25 : 3));

      if (!existingActivation && license.activations.length >= maxDevices) {
        res.status(403).json({
          activated: false,
          deviceLimitReached: true,
          maxDevices,
          error: `Device limit reached (${maxDevices} active devices). Deactivate an older device first.`,
        });
        return;
      }

      const now = new Date();
      let activeDeviceCount = license.activations.length;

      if (existingActivation) {
        await prisma.licenseActivation.update({
          where: { id: existingActivation.id },
          data: {
            lastSeenAt: now,
            ...(deviceName ? { deviceName } : {}),
          },
        });
      } else {
        await prisma.licenseActivation.create({
          data: {
            licenseId: license.id,
            deviceId,
            deviceName: deviceName || null,
            lastSeenAt: now,
          },
        });
        activeDeviceCount += 1;
      }

      if (!license.activatedAt) {
        await prisma.licenseKey.update({
          where: { id: license.id },
          data: { activatedAt: now },
        });
      }

      const normalizedPlan = normalizePlan(license.plan);
      const entitlementToken = signEntitlementToken({
        licenseId: license.id,
        rawPlan: license.plan,
        email: license.email,
        deviceId,
        licenseKey: license.key,
        expiresAt: license.expiresAt,
      });

      res.json({
        activated: true,
        plan: normalizedPlan,
        billingTier: license.plan,
        email: license.email,
        expiresAt: license.expiresAt,
        maxDevices,
        activeDevices: activeDeviceCount,
        entitlementToken,
      });
    } catch (err: any) {
      console.error('[License Verify Error]:', err);
      res.status(500).json({
        activated: false,
        error: 'Internal server error while verifying license.',
      });
    }
  }
);

// ─── POST /api/v1/license/deactivate ───────────────────────────────────────
// Allows a user to release a device seat when moving to a new computer.
router.post(
  '/deactivate',
  validateBody(DeactivateLicenseDTOSchema),
  async (req, res): Promise<void> => {
    try {
      const { key, deviceId } = req.body as { key: string; deviceId: string };
      const normalizedKey = key.toUpperCase();

      const license = await prisma.licenseKey.findUnique({
        where: { key: normalizedKey },
        select: { id: true },
      });

      if (!license) {
        res.status(404).json({ deactivated: false, error: 'License key not found.' });
        return;
      }

      await prisma.licenseActivation.deleteMany({
        where: {
          licenseId: license.id,
          deviceId,
        },
      });

      res.json({ deactivated: true });
    } catch (err: any) {
      console.error('[License Deactivate Error]:', err);
      res.status(500).json({
        deactivated: false,
        error: 'Internal server error while deactivating license.',
      });
    }
  }
);

export default router;
