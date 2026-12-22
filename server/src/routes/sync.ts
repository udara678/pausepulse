import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { syncLimiter } from '../middleware/rateLimiter';
import { validateBody, SyncDTOSchema } from '../middleware/validate';
import { authenticateToken, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

router.use(syncLimiter);

router.post(
  '/',
  authenticateToken,
  validateBody(SyncDTOSchema),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const { date, activeMinutes, idleMinutes, breaksCompleted, waterIntakeMl, pointsEarned } = req.body;

      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }

      await prisma.wellnessLog.create({
        data: {
          userId,
          date,
          activeMinutes,
          idleMinutes,
          breaksCompleted,
          waterIntakeMl,
          pointsEarned,
        },
      });

      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: {
          points: { increment: pointsEarned },
        },
        select: {
          points: true,
          streakDays: true,
        },
      });

      res.json({
        success: true,
        syncedAt: new Date().toISOString(),
        updatedStats: {
          userId,
          date,
          activeMinutes,
          idleMinutes,
          breaksCompleted,
          waterIntakeMl,
          totalPoints: updatedUser.points,
          streakDays: updatedUser.streakDays,
        },
      });
    } catch (err: any) {
      console.error('[Sync Error]:', err);
      res.status(500).json({ error: 'Failed to process sync.' });
    }
  }
);

export default router;
