import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const DEV_FALLBACK_JWT_SECRET = 'pausepulse_dev_insecure_jwt_secret_change_in_production_2026';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    FRONTEND_URL: z.string().url().default('http://localhost:5000'),
    CORS_ORIGIN: z.string().default('http://localhost:5173,http://localhost:5000,http://127.0.0.1:5173'),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters long').optional(),
    LICENSE_SIGNING_PRIVATE_KEY: z.string().min(32, 'LICENSE_SIGNING_PRIVATE_KEY is invalid').optional(),
    PAYMENT_PROVIDER: z.enum(['paddle', 'stripe']).default('paddle'),
    PADDLE_ENV: z.enum(['sandbox', 'live']).default('sandbox'),
    PADDLE_API_KEY: z.string().optional(),
    PADDLE_WEBHOOK_SECRET: z.string().optional(),
    PADDLE_CHECKOUT_URL: z.string().optional(),
    PADDLE_PRICE_ID_MONTHLY: z.string().optional(),
    PADDLE_PRICE_ID_YEARLY: z.string().optional(),
    PADDLE_PRICE_ID_TEAM_MONTHLY: z.string().optional(),
    PADDLE_PRICE_ID_TEAM_YEARLY: z.string().optional(),
    PADDLE_PRICE_ID_MONTHLY_EUR: z.string().optional(),
    PADDLE_PRICE_ID_YEARLY_EUR: z.string().optional(),
    PADDLE_PRICE_ID_TEAM_MONTHLY_EUR: z.string().optional(),
    PADDLE_PRICE_ID_TEAM_YEARLY_EUR: z.string().optional(),
    STRIPE_SECRET_KEY: z.string().optional(),
    STRIPE_WEBHOOK_SECRET: z.string().optional(),
    STRIPE_PRICE_ID_MONTHLY: z.string().optional(),
    STRIPE_PRICE_ID_YEARLY: z.string().optional(),
    STRIPE_PRICE_ID_TEAM: z.string().optional(),
    STRIPE_PRICE_ID_TEAM_MONTHLY: z.string().optional(),
    STRIPE_PRICE_ID_TEAM_YEARLY: z.string().optional(),
    STRIPE_PRICE_ID_MONTHLY_EUR: z.string().optional(),
    STRIPE_PRICE_ID_YEARLY_EUR: z.string().optional(),
    STRIPE_PRICE_ID_TEAM_MONTHLY_EUR: z.string().optional(),
    STRIPE_PRICE_ID_TEAM_YEARLY_EUR: z.string().optional(),
    BILLING_WEBHOOK_SECRET: z.string().optional(),
    RESEND_API_KEY: z.string().optional(),
    RESEND_FROM_EMAIL: z.string().default('PausePulse <noreply@pausepulse.app>'),
    DATABASE_URL: z.string().default('file:./dev.db'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && !data.JWT_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'FATAL: JWT_SECRET environment variable is required in production!',
      });
    }
    if (data.NODE_ENV === 'production' && !data.LICENSE_SIGNING_PRIVATE_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['LICENSE_SIGNING_PRIVATE_KEY'],
        message: 'FATAL: LICENSE_SIGNING_PRIVATE_KEY environment variable is required in production!',
      });
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('❌ Invalid environment variables:', parsedEnv.error.format());
  if (process.env.NODE_ENV === 'production') {
    process.exit(1);
  }
}

const rawData = parsedEnv.success
  ? parsedEnv.data
  : {
      NODE_ENV: 'development' as const,
      PORT: Number(process.env.PORT) || 5000,
      FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5000',
      CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5000,http://127.0.0.1:5173',
      JWT_SECRET: process.env.JWT_SECRET || DEV_FALLBACK_JWT_SECRET,
      LICENSE_SIGNING_PRIVATE_KEY: process.env.LICENSE_SIGNING_PRIVATE_KEY,
      PAYMENT_PROVIDER: (process.env.PAYMENT_PROVIDER === 'stripe' ? 'stripe' : 'paddle') as 'paddle' | 'stripe',
      PADDLE_ENV: (process.env.PADDLE_ENV === 'live' ? 'live' : 'sandbox') as 'sandbox' | 'live',
      PADDLE_API_KEY: process.env.PADDLE_API_KEY,
      PADDLE_WEBHOOK_SECRET: process.env.PADDLE_WEBHOOK_SECRET,
      PADDLE_CHECKOUT_URL: process.env.PADDLE_CHECKOUT_URL,
      PADDLE_PRICE_ID_MONTHLY: process.env.PADDLE_PRICE_ID_MONTHLY,
      PADDLE_PRICE_ID_YEARLY: process.env.PADDLE_PRICE_ID_YEARLY,
      PADDLE_PRICE_ID_TEAM_MONTHLY: process.env.PADDLE_PRICE_ID_TEAM_MONTHLY,
      PADDLE_PRICE_ID_TEAM_YEARLY: process.env.PADDLE_PRICE_ID_TEAM_YEARLY,
      PADDLE_PRICE_ID_MONTHLY_EUR: process.env.PADDLE_PRICE_ID_MONTHLY_EUR,
      PADDLE_PRICE_ID_YEARLY_EUR: process.env.PADDLE_PRICE_ID_YEARLY_EUR,
      PADDLE_PRICE_ID_TEAM_MONTHLY_EUR: process.env.PADDLE_PRICE_ID_TEAM_MONTHLY_EUR,
      PADDLE_PRICE_ID_TEAM_YEARLY_EUR: process.env.PADDLE_PRICE_ID_TEAM_YEARLY_EUR,
      STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
      STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
      STRIPE_PRICE_ID_MONTHLY: process.env.STRIPE_PRICE_ID_MONTHLY,
      STRIPE_PRICE_ID_YEARLY: process.env.STRIPE_PRICE_ID_YEARLY,
      STRIPE_PRICE_ID_TEAM: process.env.STRIPE_PRICE_ID_TEAM,
      STRIPE_PRICE_ID_TEAM_MONTHLY: process.env.STRIPE_PRICE_ID_TEAM_MONTHLY,
      STRIPE_PRICE_ID_TEAM_YEARLY: process.env.STRIPE_PRICE_ID_TEAM_YEARLY,
      STRIPE_PRICE_ID_MONTHLY_EUR: process.env.STRIPE_PRICE_ID_MONTHLY_EUR,
      STRIPE_PRICE_ID_YEARLY_EUR: process.env.STRIPE_PRICE_ID_YEARLY_EUR,
      STRIPE_PRICE_ID_TEAM_MONTHLY_EUR: process.env.STRIPE_PRICE_ID_TEAM_MONTHLY_EUR,
      STRIPE_PRICE_ID_TEAM_YEARLY_EUR: process.env.STRIPE_PRICE_ID_TEAM_YEARLY_EUR,
      BILLING_WEBHOOK_SECRET: process.env.BILLING_WEBHOOK_SECRET,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL || 'PausePulse <noreply@pausepulse.app>',
      DATABASE_URL: process.env.DATABASE_URL || 'file:./dev.db',
    };

export const env = {
  ...rawData,
  JWT_SECRET: rawData.JWT_SECRET || DEV_FALLBACK_JWT_SECRET,
};
