export type LegalDocId = 'terms' | 'privacy' | 'refund' | 'disclaimer';

/**
 * Central legal & billing metadata for PausePulse.
 * Update supportEmail and websiteUrl once your custom domain is registered.
 */
export const LEGAL_INFO = {
  companyName: 'PausePulse',
  supportEmail: 'support@pausepulse.app',
  websiteUrl: 'https://pausepulse.app',
  refundWindowDays: 14,
  paymentProvider: 'Paddle.com',
  lastUpdated: 'December 20, 2026',
  copyrightYear: 2026,
} as const;

export interface LegalSection {
  heading: string;
  body: string[];
}

export interface LegalDocument {
  id: LegalDocId;
  title: string;
  shortTitle: string;
  summary: string;
  sections: LegalSection[];
}

export const LEGAL_DOCUMENTS: Record<LegalDocId, LegalDocument> = {
  terms: {
    id: 'terms',
    title: 'Terms of Service',
    shortTitle: 'Terms',
    summary: 'Rules for using PausePulse, commercial license rights, and Paddle subscription billing.',
    sections: [
      {
        heading: '1. Acceptance of Terms',
        body: [
          `By downloading, installing, or using ${LEGAL_INFO.companyName} ("the App"), you agree to these Terms of Service. If you do not agree, please do not use the App.`,
        ],
      },
      {
        heading: '2. Commercial License & Device Limits',
        body: [
          `${LEGAL_INFO.companyName} is licensed, not sold. We grant you a non-exclusive, non-transferable, revocable commercial license to install and use the App according to your plan:`,
          '• Free Trial: Core focus/break timer, water tracker, calendar notes, and starter break tools.',
          '• Pro Personal ($4.99/month or $39/year): Unlocks all 9 Mood Check-ins, 7-day progress charts, Bubble Pop relax game, and all reward tiers on up to 3 personal PCs per license key.',
          '• Team Plan ($3/seat/month or $30/seat/year, minimum 5 seats): Includes all Pro features plus multi-PC anonymized wellness sync, live Company Rewards, remote PC seat management, and CSV reporting. Device activations match your paid seat count.',
          'You may not resell, redistribute, reverse-engineer, bypass license verification, or share license keys outside your allowed device or seat count.',
        ],
      },
      {
        heading: '3. Billing & Merchant of Record (Paddle)',
        body: [
          `Our order process is conducted by our online reseller ${LEGAL_INFO.paymentProvider}. ${LEGAL_INFO.paymentProvider} is the Merchant of Record for all our orders.`,
          `${LEGAL_INFO.paymentProvider} provides customer service inquiries, tax/VAT handling, invoicing, and handles refunds for purchases made through Paddle Checkout. Prices are listed in USD ($), and Paddle automatically converts to your local currency (including EUR, GBP, and 25+ supported currencies) with applicable local taxes/VAT calculated transparently at checkout.`,
          'Paid plans renew automatically at the end of each billing cycle (monthly or yearly) unless cancelled before the renewal date.',
        ],
      },
      {
        heading: '4. License Verification & Revocation',
        body: [
          'Paid features require a valid license key verified with our licensing server. The App caches a short-lived signed entitlement token (up to 72 hours) so you can continue working offline.',
          'If a subscription is cancelled, expires, or receives a full refund, access to paid features automatically returns to the Free Trial tier on the next check.',
        ],
      },
      {
        heading: '5. Intellectual Property',
        body: [
          `All software code, visual designs, trademarks, and the ${LEGAL_INFO.companyName} name and logo belong to ${LEGAL_INFO.companyName}. All rights reserved.`,
        ],
      },
      {
        heading: '6. Limitation of Liability',
        body: [
          `${LEGAL_INFO.companyName} is provided "as is" without warranties of any kind. To the maximum extent permitted by law, ${LEGAL_INFO.companyName} is not liable for indirect, incidental, or consequential damages arising from your use of the App.`,
        ],
      },
      {
        heading: '7. Contact',
        body: [
          `Questions about these Terms? Contact us at ${LEGAL_INFO.supportEmail}.`,
        ],
      },
    ],
  },

  privacy: {
    id: 'privacy',
    title: 'Privacy Policy',
    shortTitle: 'Privacy',
    summary: 'Your personal focus logs, mood check-ins, and calendar notes stay private on your device.',
    sections: [
      {
        heading: '1. Local-First Privacy Design',
        body: [
          `${LEGAL_INFO.companyName} is designed to keep your personal wellness data on your own computer. Your timer history, water logs, calendar notes, mood selections, and app preferences are stored locally on your device.`,
          'We NEVER record your keystrokes, take screenshots, capture webcam/microphone data, or track which websites or apps you use.',
        ],
      },
      {
        heading: '2. Minimal Data Used for Licensing & Billing',
        body: [
          'When you purchase a paid plan or activate a license key, we process only the minimum information required to deliver and protect your license:',
          '• Email address associated with your purchase (to deliver your license key and receipts).',
          '• License key, active plan tier, expiration/revocation status, and a one-way hashed device identifier (to enforce device limits and allow device deactivation).',
          `All payment card details and billing addresses are processed securely by our Merchant of Record, ${LEGAL_INFO.paymentProvider}. ${LEGAL_INFO.companyName} never sees or stores your full payment card numbers.`,
        ],
      },
      {
        heading: '3. Team Portal & Anonymized Metrics',
        body: [
          'If your organization uses the Team Plan, connected PCs sync only anonymized daily counts (breaks completed, focus minutes, water intake, and reward points) to display aggregated team metrics in the Team & Rewards Portal. Individual calendar notes, personal mood logs, and device activity never leave your device.',
        ],
      },
      {
        heading: '4. Data Retention & Your Rights',
        body: [
          'You can delete all local App data anytime by clearing app data or uninstalling the App, and you can release an activated device seat anytime inside Upgrade → Deactivate Device.',
          `To request deletion of your license email record or ask privacy questions (including GDPR/CCPA requests), email ${LEGAL_INFO.supportEmail}.`,
        ],
      },
    ],
  },

  refund: {
    id: 'refund',
    title: '14-Day Refund Policy',
    shortTitle: 'Refunds',
    summary: 'Full refund available within 14 days of purchase, plus easy anytime cancellation.',
    sections: [
      {
        heading: `1. ${LEGAL_INFO.refundWindowDays}-Day Money-Back Guarantee`,
        body: [
          `If you are not satisfied with ${LEGAL_INFO.companyName} Pro or Team for any reason, you may request a full refund within ${LEGAL_INFO.refundWindowDays} calendar days of your initial purchase.`,
        ],
      },
      {
        heading: '2. How Refunds Are Processed',
        body: [
          `All purchases are processed by ${LEGAL_INFO.paymentProvider} as our Merchant of Record. To request a refund within ${LEGAL_INFO.refundWindowDays} days, reply to your Paddle order receipt email, use the Paddle buyer portal link in your invoice, or email ${LEGAL_INFO.supportEmail} with your order number and purchase email.`,
          'Approved refunds are returned to your original payment method (typically within 5–10 business days depending on your bank).',
        ],
      },
      {
        heading: '3. Subscription Cancellation',
        body: [
          'You can cancel your monthly or yearly subscription at any time before your next billing date via the cancellation link in your Paddle receipt email or by contacting support.',
          'When you cancel, you will not be charged again, and you keep Pro or Team access until the end of your current paid billing period.',
        ],
      },
      {
        heading: '4. Effect of a Refund',
        body: [
          'Once a full refund is processed, the associated license key is automatically revoked and the App returns to the Free Trial tier. Your local calendar notes and settings remain safely on your device.',
        ],
      },
    ],
  },

  disclaimer: {
    id: 'disclaimer',
    title: 'Wellness & Health Disclaimer',
    shortTitle: 'Health Disclaimer',
    summary: 'PausePulse is a general workplace wellness tool, not medical or mental-health care.',
    sections: [
      {
        heading: '1. General Wellness Tool Only',
        body: [
          `${LEGAL_INFO.companyName} provides break reminders, eye-rest timers, hydration tracking, gentle desk stretches, and relaxation exercises for general everyday comfort and productivity.`,
        ],
      },
      {
        heading: '2. Not Medical or Clinical Advice',
        body: [
          'Nothing in the App is medical advice, physical therapy, psychological counseling, diagnosis, or treatment. Stop any stretch or breathing exercise immediately if you feel pain, dizziness, or discomfort.',
        ],
      },
      {
        heading: '3. Seek Professional Support When Needed',
        body: [
          'If you experience persistent eye strain, chronic pain, severe stress, anxiety, or burnout, please consult a qualified doctor or mental-health professional.',
        ],
      },
    ],
  },
};
