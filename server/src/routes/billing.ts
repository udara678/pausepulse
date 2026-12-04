import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { env } from '../config/env';

const router = Router();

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
