import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { authLimiter } from '../middleware/rateLimiter';
import { validateBody, RegisterDTOSchema, LoginDTOSchema } from '../middleware/validate';

const router = Router();

// Apply auth rate limiter to all authentication routes
router.use(authLimiter);

// ─── POST /api/v1/auth/register ─────────────────────────────────────────────
router.post(
  '/register',
  validateBody(RegisterDTOSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, email, password, companyName } = req.body;

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      // Salt rounds 12 for strong OWASP-compliant hashing
      const passwordHash = await bcrypt.hash(password, 12);

      let companyId: string | undefined;
      if (companyName) {
        const company = await prisma.company.create({
          data: { name: companyName },
        });
        companyId = company.id;
      }

      const user = await prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: 'EMPLOYEE',
          companyId,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          companyId: true,
          points: true,
          streakDays: true,
        },
      });

      const token = jwt.sign(
        { userId: user.id, email: user.email, role: user.role, companyId: user.companyId ?? undefined },
        env.JWT_SECRET,
        { expiresIn: '7d' }
      );

      res.status(201).json({
        message: 'Registration successful',
        token,
        user: {
          ...user,
          companyName: companyName || null,
        },
      });
    } catch (err: any) {
      console.error('[Auth Register Error]:', err);
      res.status(500).json({ error: 'An unexpected error occurred during registration.' });
    }
  }
);

// ─── POST /api/v1/auth/login ────────────────────────────────────────────────
router.post(
  '/login',
  validateBody(LoginDTOSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { email, password } = req.body;

      const user = await prisma.user.findUnique({ where: { email } });
      const isValid = user ? await bcrypt.compare(password, user.passwordHash) : false;

      if (!user || !isValid) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = jwt.sign(
        { userId: user.id, email: user.email, role: user.role, companyId: user.companyId ?? undefined },
        env.JWT_SECRET,
        { expiresIn: '7d' }
      );

      res.json({
        message: 'Login successful',
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          points: user.points,
          streakDays: user.streakDays,
          role: user.role,
        },
      });
    } catch (err: any) {
      console.error('[Auth Login Error]:', err);
      res.status(500).json({ error: 'An unexpected error occurred during login.' });
    }
  }
);

export default router;
