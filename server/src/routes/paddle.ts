import express, { Request, Response } from 'express';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { Resend } from 'resend';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { checkoutLimiter } from '../middleware/rateLimiter';
import { validateBody, CreateCheckoutDTOSchema } from '../middleware/validate';

const router = express.Router();
const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

const PADDLE_SIGNATURE_TOLERANCE_SECONDS = 300; // 5-minute replay protection

export function getPaddleApiBase(): string {
  return env.PADDLE_ENV === 'live'
    ? 'https://api.paddle.com'
    : 'https://sandbox-api.paddle.com';
}

export function resolvePaddlePriceId(plan: string, currency: 'USD' | 'EUR'): string | undefined {
  const isEur = currency === 'EUR';
  if (plan === 'team_monthly') {
    return (isEur ? env.PADDLE_PRICE_ID_TEAM_MONTHLY_EUR : undefined) || env.PADDLE_PRICE_ID_TEAM_MONTHLY;
  }
  if (plan === 'team_yearly' || plan === 'team') {
    return (isEur ? env.PADDLE_PRICE_ID_TEAM_YEARLY_EUR : undefined) || env.PADDLE_PRICE_ID_TEAM_YEARLY;
  }
  if (plan === 'pro_yearly' || plan === 'yearly') {
    return (isEur ? env.PADDLE_PRICE_ID_YEARLY_EUR : undefined) || env.PADDLE_PRICE_ID_YEARLY;
  }
  return (isEur ? env.PADDLE_PRICE_ID_MONTHLY_EUR : undefined) || env.PADDLE_PRICE_ID_MONTHLY;
}

/**
 * Official Paddle Billing v2 webhook signature verification.
 * Header format: `ts=1671552777;h1=eb4d0dc8853be92b7f063b9f3ba5233eb920a09459b6e6b2c26705b4364db151`
 * Supports multiple `h1` entries during Paddle webhook secret rotation.
 */
export function verifyPaddleSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  secret: string | undefined,
  nowSec = Math.floor(Date.now() / 1000)
): boolean {
  if (!signatureHeader || !secret) return false;

  const parts = signatureHeader.split(';').map((part) => part.trim());
  let timestamp: string | null = null;
  const signatures: string[] = [];

  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key === 'ts' && /^\d+$/.test(val)) {
      timestamp = val;
    } else if (key === 'h1' && /^[a-fA-F0-9]{64}$/.test(val)) {
      signatures.push(val.toLowerCase());
    }
  }

  if (!timestamp || signatures.length === 0) return false;

  const tsNum = parseInt(timestamp, 10);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > PADDLE_SIGNATURE_TOLERANCE_SECONDS) {
    return false;
  }

  const payloadStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody;
  const signedPayload = `${timestamp}:${payloadStr}`;
  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(signedPayload, 'utf8')
    .digest('hex')
    .toLowerCase();
  const expectedBuf = Buffer.from(expectedHex, 'utf8');

  return signatures.some((sig) => {
    const providedBuf = Buffer.from(sig, 'utf8');
    return providedBuf.length === expectedBuf.length && crypto.timingSafeEqual(providedBuf, expectedBuf);
  });
}

async function fetchPaddleCustomerEmail(customerId?: string | null): Promise<string> {
  if (!customerId || !env.PADDLE_API_KEY) return '';
  try {
    const res = await fetch(`${getPaddleApiBase()}/customers/${encodeURIComponent(customerId)}`, {
      headers: {
        Authorization: `Bearer ${env.PADDLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
    });
    if (!res.ok) return '';
    const json: any = await res.json().catch(() => ({}));
    return typeof json?.data?.email === 'string' ? json.data.email : '';
  } catch {
    return '';
  }
}

export async function createPaddleCheckoutSession(params: {
  plan: string;
  seats?: number;
  currency?: 'USD' | 'EUR';
}): Promise<{ ok: boolean; status: number; url?: string; transactionId?: string; error?: string }> {
  if (!env.PADDLE_API_KEY) {
    return {
      ok: false,
      status: 503,
      error: 'Paddle Billing API key is not configured on this server yet.',
    };
  }

  const normalizedCurrency: 'USD' | 'EUR' = params.currency === 'EUR' ? 'EUR' : 'USD';
  const isTeamPlan =
    params.plan === 'team' || params.plan === 'team_monthly' || params.plan === 'team_yearly';
  const quantity = isTeamPlan ? Math.max(5, Math.min(500, params.seats ?? 5)) : 1;
  const priceId = resolvePaddlePriceId(params.plan, normalizedCurrency);

  if (!priceId) {
    return {
      ok: false,
      status: 400,
      error: `Paddle price ID is not configured for plan "${params.plan}" (${normalizedCurrency}).`,
    };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    // Omit currency_code so Paddle Billing automatically detects the buyer's location
    // and converts our base USD price into EUR, GBP, CAD, AUD, JPY & 25+ local currencies
    // at fair live exchange rates without locking European buyers to inflated 1:1 EUR numbers.
    const response = await fetch(`${getPaddleApiBase()}/transactions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.PADDLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: [{ price_id: priceId, quantity }],
        collection_mode: 'automatic',
        custom_data: {
          plan: params.plan,
          seats: String(quantity),
          base_currency: 'USD',
        },
        ...(env.PADDLE_CHECKOUT_URL ? { checkout: { url: env.PADDLE_CHECKOUT_URL } } : {}),
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const body: any = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error('[Paddle Checkout API Error]:', response.status, body?.error || body);
      return {
        ok: false,
        status: 502,
        error: body?.error?.detail || 'Paddle checkout creation failed.',
      };
    }

    const transactionId: string | undefined = body?.data?.id;
    let checkoutUrl: string | undefined = body?.data?.checkout?.url;

    if (!checkoutUrl && transactionId && env.PADDLE_CHECKOUT_URL) {
      const sep = env.PADDLE_CHECKOUT_URL.includes('?') ? '&' : '?';
      checkoutUrl = `${env.PADDLE_CHECKOUT_URL}${sep}_ptxn=${encodeURIComponent(transactionId)}`;
    }

    if (!checkoutUrl) {
      return {
        ok: false,
        status: 502,
        error: 'Paddle did not return a checkout URL. Configure Default Payment Link or PADDLE_CHECKOUT_URL.',
      };
    }

    return { ok: true, status: 200, url: checkoutUrl, transactionId };
  } catch (err) {
    console.error('[Paddle Checkout Exception]:', err);
    return {
      ok: false,
      status: 502,
      error: 'Could not reach Paddle Billing API.',
    };
  }
}

async function sendLicenseEmail(params: {
  email: string;
  licenseKey: string;
  plan: string;
  maxDevices: number;
}): Promise<void> {
  if (!resend || !params.email) return;
  try {
    const planLabel = params.plan.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    await resend.emails.send({
      from: env.RESEND_FROM_EMAIL,
      to: params.email,
      subject: 'Your PausePulse License Key',
      html: `
        <div style="font-family: Inter, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px; background: #0f172a; color: #e2e8f0; border-radius: 16px;">
          <h1 style="color: #818cf8; margin-bottom: 8px;">Welcome to PausePulse!</h1>
          <p style="color: #94a3b8;">Thank you for your purchase. Here is your verified license key:</p>

          <div style="background: #1e293b; border: 1px solid #6366f1; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0;">
            <span style="font-family: monospace; font-size: 22px; font-weight: bold; color: #a5b4fc; letter-spacing: 2px;">${params.licenseKey}</span>
          </div>

          <h3 style="color: #e2e8f0;">How to activate:</h3>
          <ol style="color: #94a3b8; line-height: 1.8;">
            <li>Open PausePulse on your desktop</li>
            <li>Click <strong style="color: #a5b4fc;">Upgrade / Activate License</strong></li>
            <li>Paste your license key above and click <strong style="color: #a5b4fc;">Activate</strong></li>
          </ol>

          <p style="color: #64748b; font-size: 12px; margin-top: 28px;">
            Plan: ${planLabel} · Seats/Devices: ${params.maxDevices} · Processed by Paddle.com (14-day refund policy)
          </p>
        </div>
      `,
    });
  } catch (err) {
    console.error('[Paddle License Email Error]:', err);
  }
}

function inferPlanFromPaddleData(data: any): string {
  const customPlan = data?.custom_data?.plan;
  if (typeof customPlan === 'string' && customPlan.trim()) {
    return customPlan.trim().toLowerCase();
  }
  const priceId = data?.items?.[0]?.price?.id;
  if (priceId) {
    if (priceId === env.PADDLE_PRICE_ID_TEAM_MONTHLY || priceId === env.PADDLE_PRICE_ID_TEAM_MONTHLY_EUR) {
      return 'team_monthly';
    }
    if (priceId === env.PADDLE_PRICE_ID_TEAM_YEARLY || priceId === env.PADDLE_PRICE_ID_TEAM_YEARLY_EUR) {
      return 'team_yearly';
    }
    if (priceId === env.PADDLE_PRICE_ID_YEARLY || priceId === env.PADDLE_PRICE_ID_YEARLY_EUR) {
      return 'pro_yearly';
    }
  }
  const interval = data?.items?.[0]?.price?.billing_cycle?.interval;
  return interval === 'year' ? 'pro_yearly' : 'pro_monthly';
}

// ─── POST /api/v1/paddle/create-checkout ───────────────────────────────────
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

    const result = await createPaddleCheckoutSession({ plan, seats, currency });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({ url: result.url, transactionId: result.transactionId, provider: 'paddle' });
  }
);

// ─── POST /api/v1/paddle/webhook ───────────────────────────────────────────
// Raw JSON body middleware is registered on /api/v1/paddle/webhook in server/src/index.ts
router.post('/webhook', async (req: Request, res: Response): Promise<void> => {
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body ?? {}));
  const signatureHeader = req.headers['paddle-signature'];

  if (!env.PADDLE_WEBHOOK_SECRET) {
    res.status(503).json({ error: 'Paddle webhook verification is not configured.' });
    return;
  }

  const isValid = verifyPaddleSignature(
    rawBody,
    typeof signatureHeader === 'string' ? signatureHeader : undefined,
    env.PADDLE_WEBHOOK_SECRET
  );

  if (!isValid) {
    console.warn('[Paddle Webhook] Invalid or expired Paddle-Signature header.');
    res.status(401).json({ error: 'Invalid Paddle webhook signature.' });
    return;
  }

  let event: any;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    res.status(400).json({ error: 'Malformed Paddle JSON payload.' });
    return;
  }

  const eventType: string = event?.event_type || '';
  const data: any = event?.data || {};

  try {
    if (eventType === 'transaction.completed' || eventType === 'transaction.paid') {
      const transactionId: string | undefined = data.id;
      if (!transactionId) {
        res.status(200).json({ received: true, skipped: 'missing_transaction_id' });
        return;
      }

      // Idempotency guard for Paddle webhook retries
      const existingByTxn = await prisma.licenseKey.findUnique({
        where: { paddleTransactionId: transactionId },
      });
      if (existingByTxn) {
        res.json({ received: true, duplicate: true });
        return;
      }

      const paddleSubscriptionId: string | null = data.subscription_id || null;
      const paddleCustomerId: string | null = data.customer_id || null;

      // If this transaction is a renewal for an existing Paddle subscription, extend expiry instead of creating a new key
      if (paddleSubscriptionId) {
        const existingSubLicense = await prisma.licenseKey.findUnique({
          where: { paddleSubscriptionId },
        });
        if (existingSubLicense) {
          const periodEndRaw = data?.billing_period?.ends_at;
          const isYearly = existingSubLicense.plan.includes('yearly');
          const nextExpiry = periodEndRaw
            ? new Date(new Date(periodEndRaw).getTime() + 2 * 24 * 60 * 60 * 1000)
            : new Date(Date.now() + (isYearly ? 367 : 32) * 24 * 60 * 60 * 1000);

          await prisma.licenseKey.update({
            where: { id: existingSubLicense.id },
            data: { expiresAt: nextExpiry, revokedAt: null },
          });
          console.log(`[Paddle] Subscription renewal extended for sub=${paddleSubscriptionId}`);
          res.json({ received: true, renewed: true });
          return;
        }
      }

      const plan = inferPlanFromPaddleData(data);
      const isTeam = plan === 'team' || plan === 'team_monthly' || plan === 'team_yearly';
      const isYearly = plan === 'yearly' || plan === 'pro_yearly' || plan === 'team' || plan === 'team_yearly';

      const itemQty = Number(data?.items?.[0]?.quantity);
      const customSeats = parseInt(data?.custom_data?.seats || '', 10);
      const seatQty = Number.isFinite(itemQty) && itemQty > 0 ? itemQty : customSeats;
      const maxDevices = isTeam
        ? Math.max(5, Math.min(500, Number.isFinite(seatQty) ? seatQty : 5))
        : 3;

      const periodEndRaw = data?.billing_period?.ends_at;
      const expiresAt = periodEndRaw
        ? new Date(new Date(periodEndRaw).getTime() + 2 * 24 * 60 * 60 * 1000)
        : new Date(Date.now() + (isYearly ? 367 : 32) * 24 * 60 * 60 * 1000);

      let customerEmail: string =
        data?.customer?.email ||
        data?.billing_details?.email ||
        data?.custom_data?.email ||
        '';
      if (!customerEmail && paddleCustomerId) {
        customerEmail = await fetchPaddleCustomerEmail(paddleCustomerId);
      }

      const licenseKey = `PP-${uuidv4().toUpperCase().replace(/-/g, '').substring(0, 16)}`;

      await prisma.licenseKey.create({
        data: {
          key: licenseKey,
          email: customerEmail || 'customer@paddle.com',
          plan,
          paymentProvider: 'paddle',
          maxDevices,
          paddleTransactionId: transactionId,
          paddleCustomerId,
          paddleSubscriptionId,
          expiresAt,
        },
      });

      await sendLicenseEmail({ email: customerEmail, licenseKey, plan, maxDevices });
      console.log(`[Paddle] License issued for plan=${plan} seats=${maxDevices} txn=${transactionId}`);
    } else if (eventType === 'subscription.activated' || eventType === 'subscription.updated') {
      const subId: string | undefined = data.id;
      const status: string = data.status || '';
      if (subId) {
        const linked = await prisma.licenseKey.findUnique({
          where: { paddleSubscriptionId: subId },
          select: { id: true, plan: true },
        });

        if (linked) {
          if (status === 'canceled') {
            await prisma.licenseKey.update({
              where: { id: linked.id },
              data: { revokedAt: new Date(), expiresAt: new Date() },
            });
          } else if (status === 'active' || status === 'trialing') {
            const periodEndRaw = data?.current_billing_period?.ends_at;
            const subQty = Number(data?.items?.[0]?.quantity);
            const isTeam =
              linked.plan === 'team' ||
              linked.plan === 'team_monthly' ||
              linked.plan === 'team_yearly';
            const updatedSeats =
              isTeam && Number.isFinite(subQty) && subQty >= 5 ? Math.min(500, subQty) : undefined;

            await prisma.licenseKey.update({
              where: { id: linked.id },
              data: {
                revokedAt: null,
                ...(periodEndRaw
                  ? { expiresAt: new Date(new Date(periodEndRaw).getTime() + 2 * 24 * 60 * 60 * 1000) }
                  : {}),
                ...(updatedSeats ? { maxDevices: updatedSeats } : {}),
              },
            });

            if (updatedSeats) {
              await prisma.company.updateMany({
                where: { licenseKeyId: linked.id },
                data: { seatCount: updatedSeats },
              });
            }
          }
        }
      }
    } else if (eventType === 'subscription.canceled') {
      const subId: string | undefined = data.id;
      if (subId) {
        const periodEndRaw = data?.current_billing_period?.ends_at;
        const endDate = periodEndRaw ? new Date(periodEndRaw) : new Date();
        const immediate = endDate.getTime() <= Date.now();
        await prisma.licenseKey.updateMany({
          where: { paddleSubscriptionId: subId },
          data: immediate
            ? { revokedAt: new Date(), expiresAt: new Date() }
            : { expiresAt: endDate },
        });
        console.log(`[Paddle] Subscription canceled (${subId}), immediate=${immediate}`);
      }
    } else if (eventType === 'adjustment.created' || eventType === 'adjustment.updated') {
      const action: string = data.action || '';
      const status: string = data.status || '';
      if ((action === 'refund' || action === 'chargeback') && status === 'approved') {
        const txnId: string | undefined = data.transaction_id;
        const subId: string | undefined = data.subscription_id;
        const customerId: string | undefined = data.customer_id;
        const orFilters: any[] = [];
        if (txnId) orFilters.push({ paddleTransactionId: txnId });
        if (subId) orFilters.push({ paddleSubscriptionId: subId });
        if (customerId) orFilters.push({ paddleCustomerId: customerId });

        if (orFilters.length > 0) {
          const now = new Date();
          const updated = await prisma.licenseKey.updateMany({
            where: { OR: orFilters },
            data: { revokedAt: now, expiresAt: now },
          });
          console.log(`[Paddle] Approved ${action} processed; revoked ${updated.count} license(s)`);
        }
      }
    }

    res.json({ received: true });
  } catch (err) {
    console.error('[Paddle Webhook Handler Error]:', err);
    res.status(500).json({ error: 'Paddle webhook processing failed.' });
  }
});

export default router;
