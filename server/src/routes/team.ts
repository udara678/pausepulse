import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { normalizePlan, verifyEntitlementToken, EntitlementPayload } from '../lib/entitlement';
import { syncLimiter, authLimiter } from '../middleware/rateLimiter';
import {
  validateBody,
  TeamSyncDTOSchema,
  SetupWorkspaceDTOSchema,
} from '../middleware/validate';

const router = Router();

interface TeamEntitlementRequest extends Request {
  entitlement?: EntitlementPayload;
  activationId?: string;
  licenseRecord?: {
    id: string;
    maxDevices: number;
    plan: string;
  };
}

const DEFAULT_STARTER_REWARDS = [
  { title: '$20 Coffee Gift Card', description: 'Enjoy a coffee break on the team', pointsRequired: 1000, rewardType: 'VOUCHER' },
  { title: 'Half-Day Paid Time Off', description: 'Extra recharge time off', pointsRequired: 2500, rewardType: 'PERK' },
  { title: 'Desk Comfort Kit', description: 'Ergonomic accessory for your desk', pointsRequired: 3500, rewardType: 'HARDWARE' },
  { title: '$50 Health & Fitness Gift', description: 'Wellness & fitness gift card', pointsRequired: 5000, rewardType: 'VOUCHER' },
];

/**
 * Verifies Ed25519 X-Entitlement-Token header, checks active Team license,
 * and confirms this deviceId still holds an active seat in LicenseActivation.
 */
async function authenticateTeamEntitlement(
  req: TeamEntitlementRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = req.headers['x-entitlement-token'];
  if (typeof token !== 'string' || !token.trim()) {
    res.status(401).json({ error: 'Missing entitlement token.' });
    return;
  }

  const payload = verifyEntitlementToken(token.trim());
  if (!payload || payload.plan !== 'team') {
    res.status(403).json({ error: 'Valid Team entitlement token is required.' });
    return;
  }

  try {
    const license = await prisma.licenseKey.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        plan: true,
        maxDevices: true,
        revokedAt: true,
        expiresAt: true,
      },
    });

    if (!license || normalizePlan(license.plan) !== 'team') {
      res.status(403).json({ error: 'Team license not found.' });
      return;
    }

    if (license.revokedAt || (license.expiresAt && license.expiresAt < new Date())) {
      res.status(403).json({ error: 'Team license has expired or been revoked.' });
      return;
    }

    const activation = await prisma.licenseActivation.findUnique({
      where: {
        licenseId_deviceId: {
          licenseId: license.id,
          deviceId: payload.deviceId,
        },
      },
      select: { id: true },
    });

    if (!activation) {
      res.status(403).json({
        error: 'This device seat was removed by your Team Admin. Re-activate to rejoin.',
        seatRemoved: true,
      });
      return;
    }

    req.entitlement = payload;
    req.activationId = activation.id;
    req.licenseRecord = {
      id: license.id,
      maxDevices: license.maxDevices,
      plan: license.plan,
    };
    next();
  } catch (err) {
    console.error('[Team Entitlement Middleware Error]:', err);
    res.status(500).json({ error: 'Failed to verify team entitlement.' });
  }
}

// ─── GET /api/v1/team/config ────────────────────────────────────────────────
// Called by any connected Team PC to pull live company rewards, support link,
// and check whether the company workspace has been initialized yet.
router.get(
  '/config',
  syncLimiter,
  authenticateTeamEntitlement,
  async (req: TeamEntitlementRequest, res: Response): Promise<void> => {
    try {
      const licenseId = req.licenseRecord!.id;

      const [company, activeSeats] = await Promise.all([
        prisma.company.findUnique({
          where: { licenseKeyId: licenseId },
          include: {
            rewards: {
              orderBy: { pointsRequired: 'asc' },
            },
            users: {
              where: { role: { in: ['HR_ADMIN', 'SUPER_ADMIN'] } },
              select: { id: true },
              take: 1,
            },
          },
        }),
        prisma.licenseActivation.count({ where: { licenseId } }),
      ]);

      res.json({
        companyName: company?.name || null,
        hasWorkspace: Boolean(company),
        hasAdminAccount: Boolean(company && company.users.length > 0),
        eapHelplineUrl: company?.eapHelplineUrl || '',
        seatCount: req.licenseRecord!.maxDevices,
        activeSeats,
        rewardsActive: (company?.rewards || []).map((r) => ({
          id: r.id,
          title: r.title,
          description: r.description,
          pointsRequired: r.pointsRequired,
          type: r.rewardType,
        })),
      });
    } catch (err) {
      console.error('[Team Config Error]:', err);
      res.status(500).json({ error: 'Failed to load team configuration.' });
    }
  }
);

// ─── POST /api/v1/team/sync ─────────────────────────────────────────────────
// Called automatically by connected Team PCs to push anonymized daily stats
// (focus minutes, breaks, water, points — NO personal notes or mood journals)
// and receive live company rewards + support link in one round-trip.
router.post(
  '/sync',
  syncLimiter,
  authenticateTeamEntitlement,
  validateBody(TeamSyncDTOSchema),
  async (req: TeamEntitlementRequest, res: Response): Promise<void> => {
    try {
      const licenseId = req.licenseRecord!.id;
      const activationId = req.activationId!;
      const { date, activeMinutes, breaksCompleted, waterIntakeMl, pointsEarned } = req.body as {
        date: string;
        activeMinutes: number;
        breaksCompleted: number;
        waterIntakeMl: number;
        pointsEarned: number;
      };

      const now = new Date();

      await Promise.all([
        prisma.deviceDailyMetric.upsert({
          where: {
            activationId_date: {
              activationId,
              date,
            },
          },
          create: {
            activationId,
            licenseId,
            date,
            activeMinutes,
            breaksCompleted,
            waterIntakeMl,
            pointsEarned,
          },
          update: {
            activeMinutes,
            breaksCompleted,
            waterIntakeMl,
            pointsEarned,
          },
        }),
        prisma.licenseActivation.update({
          where: { id: activationId },
          data: { lastSeenAt: now },
        }),
      ]);

      const company = await prisma.company.findUnique({
        where: { licenseKeyId: licenseId },
        include: {
          rewards: { orderBy: { pointsRequired: 'asc' } },
        },
      });

      res.json({
        synced: true,
        syncedAt: now.toISOString(),
        companyName: company?.name || null,
        eapHelplineUrl: company?.eapHelplineUrl || '',
        rewardsActive: (company?.rewards || []).map((r) => ({
          id: r.id,
          title: r.title,
          description: r.description,
          pointsRequired: r.pointsRequired,
          type: r.rewardType,
        })),
      });
    } catch (err) {
      console.error('[Team Sync Error]:', err);
      res.status(500).json({ error: 'Failed to sync team metrics.' });
    }
  }
);

// ─── POST /api/v1/team/setup-workspace ──────────────────────────────────────
// One-time Team Admin bootstrap for a newly purchased Team License Key.
// Guarded against hijacking: once a workspace exists for this licenseKeyId, returns 409.
router.post(
  '/setup-workspace',
  authLimiter,
  authenticateTeamEntitlement,
  validateBody(SetupWorkspaceDTOSchema),
  async (req: TeamEntitlementRequest, res: Response): Promise<void> => {
    try {
      const licenseId = req.licenseRecord!.id;
      const maxDevices = req.licenseRecord!.maxDevices;
      const { companyName, adminName, email, password } = req.body as {
        companyName: string;
        adminName: string;
        email: string;
        password: string;
      };

      const existingCompany = await prisma.company.findUnique({
        where: { licenseKeyId: licenseId },
        select: { id: true },
      });

      if (existingCompany) {
        res.status(409).json({
          error: 'A company workspace already exists for this Team license. Please sign in with your Team Admin account.',
        });
        return;
      }

      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 12);

      const result = await prisma.$transaction(async (tx) => {
        const company = await tx.company.create({
          data: {
            name: companyName,
            seatCount: maxDevices,
            subscriptionStatus: 'ACTIVE',
            licenseKeyId: licenseId,
            rewards: {
              create: DEFAULT_STARTER_REWARDS,
            },
          },
        });

        const user = await tx.user.create({
          data: {
            name: adminName,
            email,
            passwordHash,
            role: 'HR_ADMIN',
            companyId: company.id,
          },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            companyId: true,
          },
        });

        return { company, user };
      });

      const token = jwt.sign(
        {
          userId: result.user.id,
          email: result.user.email,
          role: result.user.role,
          companyId: result.user.companyId ?? undefined,
        },
        env.JWT_SECRET,
        { expiresIn: '7d' }
      );

      res.status(201).json({
        message: 'Company workspace created successfully.',
        token,
        user: result.user,
        company: {
          id: result.company.id,
          name: result.company.name,
          seatCount: result.company.seatCount,
        },
      });
    } catch (err) {
      console.error('[Team Setup Workspace Error]:', err);
      res.status(500).json({ error: 'Failed to create company workspace.' });
    }
  }
);

export default router;
