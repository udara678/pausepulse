import React, { useEffect, useState } from 'react';
import { X } from '@phosphor-icons/react';
import { LEGAL_INFO } from '../config/legal';
import { IconBadge, SolarIcon, FilledIconName, IconTone } from './ui/IconBadge';

type GuideTabId = 'quickstart' | 'breaks' | 'license' | 'faq';

interface GuideSection {
  title: string;
  points: string[];
}

interface GuideTabMeta {
  id: GuideTabId;
  label: string;
  icon: FilledIconName;
  tone: IconTone;
  summary: string;
  sections: GuideSection[];
}

const GUIDE_TABS: GuideTabMeta[] = [
  {
    id: 'quickstart',
    label: 'Quick Start',
    icon: 'rocket-one',
    tone: 'indigo',
    summary: 'Get comfortable with Focus, Break & Lunch timers, hydration, and themes in 60 seconds.',
    sections: [
      {
        title: '1. Focus, Break & Lunch Timers',
        points: [
          'Use the top-right Focus / Break / Lunch selector on the Home screen to switch between 3 independent timers.',
          'Adjust session lengths anytime under Settings → Timers & Breaks (default: 25m Focus, 3m Break, 45m Lunch).',
          'While Focus is running, click Save Note to record where you stopped — PausePulse welcomes you back with your note (+10 pts).',
        ],
      },
      {
        title: '2. Hydration, Eye Rest & System Tray',
        points: [
          'Click +1 glass on Home (250ml) to log water, earn +20 pts, and keep your daily Day Streak alive.',
          'Gentle 20-20-20 Eye Rest and Hydration prompts pop up automatically. Click the top-right Speaker icon for instant Silent Mode during meetings.',
          'Closing the window hides PausePulse quietly to the Windows System Tray so timers keep running. Right-click the tray icon to open or quit.',
        ],
      },
      {
        title: '3. Themes, 3D Orb Colors & Battery Saver',
        points: [
          'Click the Sun / Moon icon in the top bar to switch between Dark Mode and Daylight Mode instantly.',
          'Open Colors in the sidebar to pick from 8 quick colors or drag the full 360° rainbow hue slider.',
          'Enable Reduce animations in Settings anytime to turn off the 3D WebGL orb and save laptop battery.',
        ],
      },
    ],
  },
  {
    id: 'breaks',
    label: 'Breaks & Notes',
    icon: 'tea-drink',
    tone: 'emerald',
    summary: 'Use all 13 short break tools, private Calendar notes, and Personal Milestones.',
    sections: [
      {
        title: '1. 13 Guided Break Tools & Mood Check-In',
        points: [
          'Open Breaks in the sidebar for short 1–3 minute activities: 20-20-20 Eye Rest, Desk Stretch, Quick Energy Boost, Short Walk, Calm Breathing, Slow Breath Out, 5-4-3-2-1 Grounding, Clear Your Mind, 3 Good Things, Pick Top 1 Task, and Thank Someone.',
          'Use Mood Check-In to pick how you feel and jump straight into a matched recovery activity.',
          'Bubble Pop Game (Pro) offers a quick relaxing reset between sprints (+30 pts).',
        ],
      },
      {
        title: '2. Calendar, Private Notes & World Time Zones',
        points: [
          'Open Calendar in the sidebar, click any day, press + Add Note, pick a color tag, and press Ctrl + Enter to save.',
          'Use the Country & Time Zone dropdowns at the top to keep your automatic local clock or follow a remote team time zone.',
        ],
      },
      {
        title: '3. Personal Milestones & My Personal Treats',
        points: [
          'Open Milestones in the sidebar to track daily habit goals and climb 4 tiers: Starter, Regular, Pro Master, and Champion.',
          'Create your own private self-reward goals (like enjoying a favorite coffee or extra relaxing break) — saved privately on your PC.',
        ],
      },
    ],
  },
  {
    id: 'license',
    label: 'Pro & Team',
    icon: 'crown-three',
    tone: 'amber',
    summary: 'How to activate a Pro Personal key (up to 3 PCs) or connect a 5+ seat Team Workspace.',
    sections: [
      {
        title: '1. Activating Pro Personal ($4.99/mo or $39/yr)',
        points: [
          'Click the top-right Plan Badge to open Upgrade PausePulse, choose Monthly or Yearly, and click Buy Pro.',
          'Paddle Checkout opens in your browser and automatically converts to your local currency (EUR, GBP, USD & 25+ currencies).',
          'Paste the PP-XXXX license key emailed to you into Already purchased? Activate here and click Activate.',
          'Use one Pro key on up to 3 personal PCs. Moving computers? Click Upgrade → Deactivate Device to free a slot anytime.',
        ],
      },
      {
        title: '2. Connecting a Team Plan ($3/seat/mo or $30/seat/yr, min 5 seats)',
        points: [
          'Buy the number of PC seats you need (5 to 500) to receive one shared Team License Key.',
          'Share that key with your team — each member activates it inside Upgrade PausePulse to unlock Pro and sync anonymized daily totals automatically.',
          'Team Admins: click the bottom-left Profile icon → Team Portal to set up your admin account, publish live Company Rewards, remove inactive PC seats, and export CSV reports.',
        ],
      },
    ],
  },
  {
    id: 'faq',
    label: 'FAQ & Help',
    icon: 'info',
    tone: 'sky',
    summary: 'Quick answers on privacy, offline grace, billing, and our 14-day refund policy.',
    sections: [
      {
        title: 'Does PausePulse track my screen, apps, or keystrokes?',
        points: [
          'Never. Your calendar notes, checkpoint reminders, mood check-ins, and personal treats stay 100% locally on your own Windows PC.',
          'On the Team Plan, only anonymized daily counts (focus minutes, breaks, water, points) are aggregated for the Team Portal.',
        ],
      },
      {
        title: 'Does PausePulse work offline?',
        points: [
          'Yes! All timers, 3D visuals, hydration logs, break tools, and calendar notes work completely offline.',
          'Verified Pro & Team keys cache a signed encrypted token (72-hour offline grace) so temporary Wi-Fi drops never lock you out.',
        ],
      },
      {
        title: 'How do cancellations and 14-day refunds work?',
        points: [
          `Billing and refunds are handled securely by ${LEGAL_INFO.paymentProvider} (Merchant of Record).`,
          `Cancel anytime from your Paddle receipt email, or email ${LEGAL_INFO.supportEmail} within ${LEGAL_INFO.refundWindowDays} days of purchase for a full refund.`,
        ],
      },
    ],
  },
];

interface UserGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UserGuideModal: React.FC<UserGuideModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<GuideTabId>('quickstart');

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const current = GUIDE_TABS.find((t) => t.id === activeTab) || GUIDE_TABS[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-guide-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-3xl border border-[var(--border)] glass-modal text-[var(--text)] shadow-2xl overflow-hidden animate-in zoom-in-95">
        {/* Top Header */}
        <div className="p-5 pb-3 border-b border-[var(--border)] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <IconBadge name={current.icon} tone={current.tone} size="md" />
            <div className="min-w-0">
              <h2 id="user-guide-modal-title" className="text-base font-black tracking-tight text-[var(--text)] truncate">
                PausePulse User Guide &amp; FAQ
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                {current.summary}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close user guide"
            className="p-1.5 rounded-xl border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer shrink-0"
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        {/* Section Switcher Tabs */}
        <div className="px-5 py-2.5 border-b border-[var(--border)]/60 flex items-center gap-1.5 flex-wrap shrink-0 bg-[var(--surface-2)]/40">
          {GUIDE_TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)] shadow-xs'
                    : 'border-[var(--border)] glass-pill text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'
                }`}
              >
                <SolarIcon
                  name={tab.icon}
                  tone={isSelected ? 'current' : tab.tone}
                  variant={isSelected ? 'duotone' : 'linear'}
                  size={15}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs leading-relaxed">
          {current.sections.map((section) => (
            <section key={section.title} className="p-3.5 rounded-2xl glass-pill border border-[var(--border)]/70 space-y-2">
              <h3 className="text-xs font-extrabold text-[var(--text)] tracking-tight">
                {section.title}
              </h3>
              <ul className="space-y-1.5 text-[var(--text-muted)] list-disc pl-4">
                {section.points.map((pt, idx) => (
                  <li key={idx}>{pt}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 shrink-0 bg-[var(--surface-2)]/40">
          <a
            href={`${LEGAL_INFO.websiteUrl}/guide.html`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-bold text-[var(--accent)] hover:underline inline-flex items-center gap-1"
          >
            <span>Open full web guide</span>
            <SolarIcon name="ui-arrow-up-right" tone="current" variant="linear" size={12} />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
