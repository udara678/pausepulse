import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { env } from '../config/env';
import { checkoutLimiter } from '../middleware/rateLimiter';
import { validateBody, CreateCheckoutDTOSchema } from '../middleware/validate';
import { createPaddleCheckoutSession } from './paddle';
import { createStripeCheckoutSession } from './stripe';

const router = Router();

// ─── GET /api/v1/billing/config ────────────────────────────────────────────
// Exposes non-secret billing metadata (provider, currencies, min team seats)
router.get('/config', (_req: Request, res: Response): void => {
  const paddleConfigured = Boolean(env.PADDLE_API_KEY);
  const stripeConfigured = Boolean(env.STRIPE_SECRET_KEY);
  const activeProvider =
    env.PAYMENT_PROVIDER === 'stripe' && stripeConfigured
      ? 'stripe'
      : paddleConfigured
      ? 'paddle'
      : stripeConfigured
      ? 'stripe'
      : env.PAYMENT_PROVIDER;

  res.json({
    provider: activeProvider,
    paddleEnv: env.PADDLE_ENV,
    checkoutConfigured: paddleConfigured || stripeConfigured,
    baseCurrency: 'USD',
    autoLocalCurrency: true,
    minTeamSeats: 5,
    maxTeamSeats: 500,
  });
});

// ─── POST /api/v1/billing/create-checkout ──────────────────────────────────
// Unified checkout endpoint: routes to Paddle (default) or Stripe based on server config
router.post(
  '/create-checkout',
  checkoutLimiter,
  validateBody(CreateCheckoutDTOSchema),
  async (req: Request, res: Response): Promise<void> => {
    const { plan, seats, currency = 'USD' } = req.body as {
      plan: string;
      seats?: number;
      currency?: 'USD' | 'EUR';
    };

    const usePaddle =
      (env.PAYMENT_PROVIDER === 'paddle' && Boolean(env.PADDLE_API_KEY)) ||
      (Boolean(env.PADDLE_API_KEY) && !env.STRIPE_SECRET_KEY);

    if (usePaddle) {
      const result = await createPaddleCheckoutSession({ plan, seats, currency });
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ url: result.url, transactionId: result.transactionId, provider: 'paddle' });
      return;
    }

    if (env.STRIPE_SECRET_KEY) {
      const result = await createStripeCheckoutSession({ plan, seats, currency });
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ url: result.url, provider: 'stripe' });
      return;
    }

    res.status(503).json({
      error: 'Online checkout is not configured yet. Configure Paddle Billing API keys on the server.',
    });
  }
);

// ─── POST /api/v1/billing/webhook ──────────────────────────────────────────
// Generic HMAC-SHA256 webhook fallback (Paddle uses /api/v1/paddle/webhook)
router.post('/webhook', (req: Request, res: Response): void => {
  const secret = env.BILLING_WEBHOOK_SECRET;
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body ?? {}));

  if (!secret) {
    res.status(503).json({ error: 'Billing webhook verification is not configured.' });
    return;
  }

  const signature = req.headers['x-signature'];
  if (typeof signature !== 'string' || !signature) {
    res.status(401).json({ error: 'Missing webhook signature.' });
    return;
  }

  const expectedHex = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const providedBuf = Buffer.from(signature, 'utf8');

  if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    res.status(401).json({ error: 'Invalid webhook signature.' });
    return;
  }

  let event: any;
  try {
    event = Buffer.isBuffer(req.body) ? JSON.parse(rawBody.toString('utf8')) : req.body;
  } catch {
    res.status(400).json({ error: 'Malformed JSON payload.' });
    return;
  }

  const eventName = event?.meta?.event_name || event?.type || 'unknown';
  console.log(`[Billing Webhook] Verified event: ${eventName}`);

  res.status(200).json({ received: true });
});

export default router;
