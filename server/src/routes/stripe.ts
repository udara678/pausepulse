import express from 'express';
import Stripe from 'stripe';
import { v4 as uuidv4 } from 'uuid';
import { Resend } from 'resend';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { checkoutLimiter } from '../middleware/rateLimiter';
import { validateBody, CreateCheckoutDTOSchema } from '../middleware/validate';

const router = express.Router();
const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

const stripe = env.STRIPE_SECRET_KEY
  ? new Stripe(env.STRIPE_SECRET_KEY, {
      apiVersion: '2024-12-18.acacia' as any,
    })
  : null;

function extractStripeId(val: unknown): string | null {
  if (typeof val === 'string' && val.length > 0) return val;
  if (val && typeof val === 'object' && 'id' in val && typeof (val as any).id === 'string') {
    return (val as any).id;
  }
  return null;
}

export async function createStripeCheckoutSession(params: {
  plan: string;
  seats?: number;
  currency?: 'USD' | 'EUR';
}): Promise<{ ok: boolean; status: number; url?: string; error?: string }> {
  if (!stripe) {
    return {
      ok: false,
      status: 503,
      error: 'Stripe integration is not configured on this server.',
    };
  }

  const normalizedCurrency: 'USD' | 'EUR' = params.currency === 'EUR' ? 'EUR' : 'USD';
  const isEur = normalizedCurrency === 'EUR';
  const isTeamPlan =
    params.plan === 'team' || params.plan === 'team_monthly' || params.plan === 'team_yearly';
  const quantity = isTeamPlan ? Math.max(5, Math.min(500, params.seats ?? 5)) : 1;

  const priceId =
    params.plan === 'team_monthly'
      ? (isEur ? env.STRIPE_PRICE_ID_TEAM_MONTHLY_EUR : undefined) ||
        env.STRIPE_PRICE_ID_TEAM_MONTHLY ||
        env.STRIPE_PRICE_ID_TEAM
      : params.plan === 'team_yearly' || params.plan === 'team'
      ? (isEur ? env.STRIPE_PRICE_ID_TEAM_YEARLY_EUR : undefined) ||
        env.STRIPE_PRICE_ID_TEAM_YEARLY ||
        env.STRIPE_PRICE_ID_TEAM
      : params.plan === 'pro_yearly' || params.plan === 'yearly'
      ? (isEur ? env.STRIPE_PRICE_ID_YEARLY_EUR : undefined) || env.STRIPE_PRICE_ID_YEARLY
      : (isEur ? env.STRIPE_PRICE_ID_MONTHLY_EUR : undefined) || env.STRIPE_PRICE_ID_MONTHLY;

  if (!priceId) {
    return { ok: false, status: 400, error: 'Invalid or unconfigured Stripe plan price ID.' };
  }

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      currency: normalizedCurrency.toLowerCase(),
      line_items: [{ price: priceId, quantity }],
      success_url: `${env.FRONTEND_URL}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.FRONTEND_URL}/#pricing`,
      metadata: { plan: params.plan, seats: String(quantity), currency: normalizedCurrency },
      subscription_data: {
        metadata: { plan: params.plan, seats: String(quantity), currency: normalizedCurrency },
      },
    });
    return { ok: true, status: 200, url: session.url || undefined };
  } catch (err) {
    console.error('[Stripe Checkout Error]:', err);
    return { ok: false, status: 500, error: 'Failed to initiate Stripe checkout session.' };
  }
}

// ─── POST /api/stripe/create-checkout ──────────────────────────────────────
router.post(
  '/create-checkout',
  checkoutLimiter,
  validateBody(CreateCheckoutDTOSchema),
  async (req, res): Promise<void> => {
    const { plan, seats, currency = 'USD' } = req.body as {
      plan: string;
      seats?: number;
      currency?: 'USD' | 'EUR';
    };

    const result = await createStripeCheckoutSession({ plan, seats, currency });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({ url: result.url, provider: 'stripe' });
  }
);

// ─── POST /api/stripe/webhook ───────────────────────────────────────────────
// Raw body middleware is already registered on /api/stripe/webhook in server/src/index.ts
router.post('/webhook', async (req, res): Promise<void> => {
  const sig = req.headers['stripe-signature'];

  if (!sig || !env.STRIPE_WEBHOOK_SECRET || !stripe) {
    res.status(400).json({ error: 'Webhook signature verification unavailable.' });
    return;
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    res.status(400).send('Webhook Error: Signature verification failed');
    return;
  }

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;

      // Only issue licenses for actually paid checkout sessions
      if (session.payment_status && session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
        res.json({ received: true, skipped: 'unpaid' });
        return;
      }

      const customerEmail = session.customer_email || session.customer_details?.email || '';
      const plan = session.metadata?.plan || 'monthly';
      const stripeCustomerId = extractStripeId(session.customer);
      const stripeSubscriptionId = extractStripeId(session.subscription);

      // Idempotency guard: avoid issuing duplicate license keys on Stripe webhook retries
      const existing = await prisma.licenseKey.findFirst({
        where: { stripeSessionId: session.id },
      });
      if (existing) {
        res.json({ received: true, duplicate: true });
        return;
      }

      const licenseKey = `PP-${uuidv4().toUpperCase().replace(/-/g, '').substring(0, 16)}`;
      const isYearly = plan === 'yearly' || plan === 'pro_yearly' || plan === 'team' || plan === 'team_yearly';
      const isTeam = plan === 'team' || plan === 'team_monthly' || plan === 'team_yearly';
      const durationDays = isYearly ? 367 : 32; // +2 day renewal buffer
      const parsedSeats = parseInt(session.metadata?.seats || '', 10);
      const maxDevices = isTeam
        ? Math.max(5, Math.min(500, Number.isFinite(parsedSeats) ? parsedSeats : 5))
        : 3;

      await prisma.licenseKey.create({
        data: {
          key: licenseKey,
          email: customerEmail,
          plan,
          paymentProvider: 'stripe',
          maxDevices,
          stripeSessionId: session.id,
          stripeCustomerId,
          stripeSubscriptionId,
          expiresAt: new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000),
        },
      });

      if (resend && customerEmail) {
        try {
          await resend.emails.send({
            from: env.RESEND_FROM_EMAIL,
            to: customerEmail,
            subject: 'Your PausePulse License Key',
            html: `
              <div style="font-family: Inter, sans-serif; max-width: 500px; margin: 0 auto; padding: 32px; background: #0f172a; color: #e2e8f0; border-radius: 16px;">
                <h1 style="color: #6366f1; margin-bottom: 8px;">Welcome to PausePulse!</h1>
                <p style="color: #94a3b8;">Thank you for your purchase. Here is your license key:</p>

                <div style="background: #1e293b; border: 1px solid #6366f1; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0;">
                  <span style="font-family: monospace; font-size: 22px; font-weight: bold; color: #a5b4fc; letter-spacing: 2px;">${licenseKey}</span>
                </div>

                <h3 style="color: #e2e8f0;">How to activate:</h3>
                <ol style="color: #94a3b8; line-height: 1.8;">
                  <li>Open PausePulse on your desktop</li>
                  <li>Open the <strong style="color: #6366f1;">Upgrade / Activate License</strong> dialog</li>
                  <li>Paste your key above and click <strong style="color: #6366f1;">Activate</strong></li>
                </ol>

                <p style="color: #64748b; font-size: 12px; margin-top: 32px;">
                  Plan: ${plan.charAt(0).toUpperCase() + plan.slice(1)} | Max Devices: ${maxDevices}
                </p>
              </div>
            `,
          });
        } catch (emailErr) {
          console.error('Failed to send license key email:', emailErr);
        }
      }

      console.log(`[Stripe] License issued for plan=${plan} session=${session.id}`);
    } else if (event.type === 'invoice.paid') {
      // Extend subscription expiry on successful renewal payment
      const invoice = event.data.object as any;
      const subscriptionId =
        extractStripeId(invoice.subscription) ||
        extractStripeId(invoice.parent?.subscription_details?.subscription);
      const customerId = extractStripeId(invoice.customer);

      const linePeriodEnd = invoice.lines?.data?.[0]?.period?.end;
      const nextExpiry = typeof linePeriodEnd === 'number'
        ? new Date((linePeriodEnd + 2 * 24 * 60 * 60) * 1000) // +2 day grace buffer
        : new Date(Date.now() + 32 * 24 * 60 * 60 * 1000);

      if (subscriptionId) {
        await prisma.licenseKey.updateMany({
          where: { stripeSubscriptionId: subscriptionId },
          data: { expiresAt: nextExpiry, revokedAt: null },
        });
      } else if (customerId) {
        await prisma.licenseKey.updateMany({
          where: { stripeCustomerId: customerId },
          data: { expiresAt: nextExpiry, revokedAt: null },
        });
      }
      console.log(`[Stripe] Renewal processed for subscription=${subscriptionId || customerId}`);
    } else if (event.type === 'customer.subscription.updated') {
      const sub = event.data.object as Stripe.Subscription;
      const status = sub.status;
      const currentPeriodEnd = (sub as any).current_period_end;
      const subQuantity = sub.items?.data?.[0]?.quantity;

      if (status === 'canceled' || status === 'unpaid') {
        await prisma.licenseKey.updateMany({
          where: { stripeSubscriptionId: sub.id },
          data: { revokedAt: new Date(), expiresAt: new Date() },
        });
      } else if (status === 'active') {
        const linkedLicense = await prisma.licenseKey.findFirst({
          where: { stripeSubscriptionId: sub.id },
          select: { id: true, plan: true },
        });
        const isTeam =
          linkedLicense?.plan === 'team' ||
          linkedLicense?.plan === 'team_monthly' ||
          linkedLicense?.plan === 'team_yearly';
        const updatedSeats =
          isTeam && typeof subQuantity === 'number' && subQuantity >= 5
            ? Math.min(500, subQuantity)
            : undefined;

        await prisma.licenseKey.updateMany({
          where: { stripeSubscriptionId: sub.id },
          data: {
            revokedAt: null,
            ...(typeof currentPeriodEnd === 'number'
              ? { expiresAt: new Date((currentPeriodEnd + 2 * 24 * 60 * 60) * 1000) }
              : {}),
            ...(updatedSeats ? { maxDevices: updatedSeats } : {}),
          },
        });

        if (linkedLicense && updatedSeats) {
          await prisma.company.updateMany({
            where: { licenseKeyId: linkedLicense.id },
            data: { seatCount: updatedSeats },
          });
        }
      }
    } else if (event.type === 'customer.subscription.deleted') {
      const sub = event.data.object as Stripe.Subscription;
      const customerId = extractStripeId(sub.customer);
      const now = new Date();

      const updated = await prisma.licenseKey.updateMany({
        where: {
          OR: [
            { stripeSubscriptionId: sub.id },
            ...(customerId ? [{ stripeCustomerId: customerId }] : []),
          ],
        },
        data: { revokedAt: now, expiresAt: now },
      });
      console.log(`[Stripe] Subscription deleted (${sub.id}); revoked ${updated.count} license(s)`);
    } else if (event.type === 'charge.refunded') {
      const charge = event.data.object as Stripe.Charge;
      // Revoke access on full refund
      if (charge.refunded) {
        const customerId = extractStripeId(charge.customer);
        if (customerId) {
          const now = new Date();
          const updated = await prisma.licenseKey.updateMany({
            where: { stripeCustomerId: customerId },
            data: { revokedAt: now, expiresAt: now },
          });
          console.log(`[Stripe] Full refund processed for customer=${customerId}; revoked ${updated.count} license(s)`);
        }
      }
    }

    res.json({ received: true });
  } catch (err: any) {
    console.error('[Stripe Webhook Handler Error]:', err);
    res.status(500).json({ error: 'Webhook processing failed.' });
  }
});

export default router;
