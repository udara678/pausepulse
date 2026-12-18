import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { authenticateToken, requireRoles, AuthenticatedRequest } from '../middleware/auth';
import { validateBody, RewardDTOSchema, SupportLinkDTOSchema } from '../middleware/validate';

const router = Router();

router.use(authenticateToken, requireRoles(['HR_ADMIN', 'SUPER_ADMIN']));

function getDateDaysAgo(days: number): string {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function resolveAdminCompany(req: AuthenticatedRequest) {
  const userId = req.user?.userId;
  if (!userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { companyId: true },
  });
  const companyId = user?.companyId || req.user?.companyId;
  if (!companyId) return null;

  return prisma.company.findUnique({
    where: { id: companyId },
    include: {
      licenseKey: {
        select: {
          id: true,
          key: true,
          plan: true,
          maxDevices: true,
          expiresAt: true,
          revokedAt: true,
        },
      },
      rewards: {
        orderBy: { pointsRequired: 'asc' },
      },
    },
  });
}

// ─── GET /api/v1/hr/dashboard ──────────────────────────────────────────────
// Real live anonymized metrics aggregated from all connected Team PCs.
router.get('/dashboard', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const company = await resolveAdminCompany(req);
    if (!company) {
      res.status(404).json({ error: 'Company workspace not found for this admin account.' });
      return;
    }

    const licenseId = company.licenseKey?.id;
    const totalSeats = company.licenseKey?.maxDevices || company.seatCount || 5;
    const sinceDate = getDateDaysAgo(30);

    const [activations, metrics] = licenseId
      ? await Promise.all([
          prisma.licenseActivation.findMany({
            where: { licenseId },
            orderBy: { lastSeenAt: 'desc' },
            select: {
              id: true,
              deviceId: true,
              deviceName: true,
              lastSeenAt: true,
              createdAt: true,
            },
          }),
          prisma.deviceDailyMetric.findMany({
            where: {
              licenseId,
              date: { gte: sinceDate },
            },
            select: {
              activationId: true,
              date: true,
              activeMinutes: true,
              breaksCompleted: true,
              waterIntakeMl: true,
            },
          }),
        ])
      : [[], []];

    const activeSeats = activations.length;
    const totalBreaksCompletedThisMonth = metrics.reduce((sum, m) => sum + m.breaksCompleted, 0);
    const totalActiveMinutes = metrics.reduce((sum, m) => sum + m.activeMinutes, 0);
    const totalWaterMl = metrics.reduce((sum, m) => sum + m.waterIntakeMl, 0);

    const metricDaysCount = Math.max(1, metrics.length);
    const monthlyHydrationAvgMl = metrics.length > 0 ? Math.round(totalWaterMl / metricDaysCount) : 0;
    const averageBreaksPerDay =
      metrics.length > 0 ? Math.round((totalBreaksCompletedThisMonth / metricDaysCount) * 10) / 10 : 0;
    const averageFocusSessionMins =
      metrics.length > 0 ? Math.round(totalActiveMinutes / metricDaysCount) : 0;

    // Team participation %: ratio of synced device-days hitting >= 4 breaks (or active ratio if new)
    let teamWellnessScore = 0;
    if (metrics.length > 0) {
      const compliantDays = metrics.filter((m) => m.breaksCompleted >= 4 || m.waterIntakeMl >= 1500).length;
      teamWellnessScore = Math.round((compliantDays / metrics.length) * 100);
    } else if (activeSeats > 0) {
      teamWellnessScore = Math.min(100, Math.round((activeSeats / totalSeats) * 100));
    }

    res.json({
      companyId: company.id,
      companyName: company.name,
      eapHelplineUrl: company.eapHelplineUrl || '',
      totalSeats,
      activeSeats,
      teamWellnessScore,
      monthlyHydrationAvgMl,
      anonymizedStats: {
        averageBreaksPerDay,
        averageFocusSessionMins,
        totalBreaksCompletedThisMonth,
      },
      connectedDevices: activations.map((a) => ({
        id: a.id,
        deviceName: a.deviceName || 'Desktop PC',
        deviceIdShort: `${a.deviceId.slice(0, 6)}…${a.deviceId.slice(-4)}`,
        lastSeenAt: a.lastSeenAt.toISOString(),
        connectedAt: a.createdAt.toISOString(),
      })),
      rewardsActive: company.rewards.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        pointsRequired: r.pointsRequired,
        type: r.rewardType,
      })),
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[HR Dashboard Error]:', err);
    res.status(500).json({ error: 'Failed to retrieve HR dashboard metrics.' });
  }
});

// ─── POST /api/v1/hr/rewards ───────────────────────────────────────────────
router.post(
  '/rewards',
  validateBody(RewardDTOSchema),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const company = await resolveAdminCompany(req);
      if (!company) {
        res.status(404).json({ error: 'Company workspace not found.' });
        return;
      }

      const { title, description, pointsRequired, type } = req.body as {
        title: string;
        description?: string;
        pointsRequired: number;
        type: string;
      };

      const created = await prisma.reward.create({
        data: {
          companyId: company.id,
          title,
          description: description || '',
          pointsRequired,
          rewardType: type,
        },
      });

      res.status(201).json({
        id: created.id,
        title: created.title,
        description: created.description,
        pointsRequired: created.pointsRequired,
        type: created.rewardType,
      });
    } catch (err) {
      console.error('[HR Create Reward Error]:', err);
      res.status(500).json({ error: 'Failed to create company reward.' });
    }
  }
);

// ─── PUT /api/v1/hr/rewards/:id ────────────────────────────────────────────
router.put(
  '/rewards/:id',
  validateBody(RewardDTOSchema),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const company = await resolveAdminCompany(req);
      if (!company) {
        res.status(404).json({ error: 'Company workspace not found.' });
        return;
      }

      const rewardId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const existing = await prisma.reward.findFirst({
        where: { id: rewardId, companyId: company.id },
      });
      if (!existing) {
        res.status(404).json({ error: 'Reward not found for your company.' });
        return;
      }

      const { title, description, pointsRequired, type } = req.body as {
        title: string;
        description?: string;
        pointsRequired: number;
        type: string;
      };

      const updated = await prisma.reward.update({
        where: { id: existing.id },
        data: {
          title,
          description: description ?? existing.description,
          pointsRequired,
          rewardType: type,
        },
      });

      res.json({
        id: updated.id,
        title: updated.title,
        description: updated.description,
        pointsRequired: updated.pointsRequired,
        type: updated.rewardType,
      });
    } catch (err) {
      console.error('[HR Update Reward Error]:', err);
      res.status(500).json({ error: 'Failed to update company reward.' });
    }
  }
);

// ─── DELETE /api/v1/hr/rewards/:id ─────────────────────────────────────────
router.delete('/rewards/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const company = await resolveAdminCompany(req);
    if (!company) {
      res.status(404).json({ error: 'Company workspace not found.' });
      return;
    }

    const rewardId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const result = await prisma.reward.deleteMany({
      where: { id: rewardId, companyId: company.id },
    });

    if (result.count === 0) {
      res.status(404).json({ error: 'Reward not found for your company.' });
      return;
    }

    res.json({ deleted: true });
  } catch (err) {
    console.error('[HR Delete Reward Error]:', err);
    res.status(500).json({ error: 'Failed to delete company reward.' });
  }
});

// ─── PUT /api/v1/hr/support-link ───────────────────────────────────────────
router.put(
  '/support-link',
  validateBody(SupportLinkDTOSchema),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const company = await resolveAdminCompany(req);
      if (!company) {
        res.status(404).json({ error: 'Company workspace not found.' });
        return;
      }

      const { url } = req.body as { url: string };
      await prisma.company.update({
        where: { id: company.id },
        data: { eapHelplineUrl: url || null },
      });

      res.json({ saved: true, url });
    } catch (err) {
      console.error('[HR Support Link Error]:', err);
      res.status(500).json({ error: 'Failed to update support link.' });
    }
  }
);

// ─── DELETE /api/v1/hr/devices/:activationId ───────────────────────────────
// Remotely frees a seat by disconnecting a PC from the company's Team license.
router.delete(
  '/devices/:activationId',
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const company = await resolveAdminCompany(req);
      if (!company || !company.licenseKey) {
        res.status(404).json({ error: 'Linked Team license not found.' });
        return;
      }

      const activationId = Array.isArray(req.params.activationId)
        ? req.params.activationId[0]
        : req.params.activationId;
      const deleted = await prisma.licenseActivation.deleteMany({
        where: {
          id: activationId,
          licenseId: company.licenseKey.id,
        },
      });

      if (deleted.count === 0) {
        res.status(404).json({ error: 'Connected device not found on your Team license.' });
        return;
      }

      res.json({ removed: true });
    } catch (err) {
      console.error('[HR Remove Device Error]:', err);
      res.status(500).json({ error: 'Failed to remove connected device.' });
    }
  }
);

export default router;
