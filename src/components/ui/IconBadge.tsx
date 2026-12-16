import React from 'react';
import type { IconProps } from '@phosphor-icons/react';
import {
  PersonArmsSpread,
  Eye,
  FlowerLotus,
  Wind,
  Lightning,
  NotePencil,
  Heart,
  ListChecks,
  PaperPlaneTilt,
  Footprints,
  Smiley,
  GameController,
  Drop,
  Timer,
  Coffee,
  Island,
  Armchair,
  Barbell,
  Trophy,
  Gift,
  Ticket,
  Sparkle,
} from '@phosphor-icons/react';

export type IconTone =
  | 'accent'
  | 'indigo'
  | 'violet'
  | 'cyan'
  | 'sky'
  | 'emerald'
  | 'teal'
  | 'amber'
  | 'orange'
  | 'rose'
  | 'pink'
  | 'slate';

export type IconBadgeSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const TONE_CLASSES: Record<IconTone, string> = {
  accent:
    'from-[var(--accent)]/22 via-[var(--accent)]/12 to-[var(--accent)]/5 border-[var(--accent)]/30 text-[var(--accent)]',
  indigo:
    'from-indigo-500/22 via-indigo-500/10 to-indigo-500/5 border-indigo-500/30 text-indigo-600 dark:text-indigo-400',
  violet:
    'from-violet-500/22 via-violet-500/10 to-violet-500/5 border-violet-500/30 text-violet-600 dark:text-violet-400',
  cyan:
    'from-cyan-500/22 via-cyan-500/10 to-cyan-500/5 border-cyan-500/30 text-cyan-600 dark:text-cyan-400',
  sky:
    'from-sky-500/22 via-sky-500/10 to-sky-500/5 border-sky-500/30 text-sky-600 dark:text-sky-400',
  emerald:
    'from-emerald-500/22 via-emerald-500/10 to-emerald-500/5 border-emerald-500/30 text-emerald-600 dark:text-emerald-400',
  teal:
    'from-teal-500/22 via-teal-500/10 to-teal-500/5 border-teal-500/30 text-teal-600 dark:text-teal-400',
  amber:
    'from-amber-500/22 via-amber-500/10 to-amber-500/5 border-amber-500/30 text-amber-600 dark:text-amber-400',
  orange:
    'from-orange-500/22 via-orange-500/10 to-orange-500/5 border-orange-500/30 text-orange-600 dark:text-orange-400',
  rose:
    'from-rose-500/22 via-rose-500/10 to-rose-500/5 border-rose-500/30 text-rose-600 dark:text-rose-400',
  pink:
    'from-pink-500/22 via-pink-500/10 to-pink-500/5 border-pink-500/30 text-pink-600 dark:text-pink-400',
  slate:
    'from-slate-500/20 via-slate-500/10 to-slate-500/5 border-slate-500/25 text-slate-600 dark:text-slate-300',
};

const SIZE_CLASSES: Record<IconBadgeSize, { box: string; icon: number }> = {
  xs: { box: 'w-7 h-7 rounded-lg', icon: 15 },
  sm: { box: 'w-8 h-8 rounded-xl', icon: 17 },
  md: { box: 'w-9 h-9 rounded-xl', icon: 19 },
  lg: { box: 'w-11 h-11 rounded-2xl', icon: 22 },
  xl: { box: 'w-14 h-14 rounded-2xl', icon: 28 },
};

export interface IconBadgeProps {
  icon: React.ComponentType<IconProps>;
  tone?: IconTone;
  size?: IconBadgeSize;
  weight?: IconProps['weight'];
  className?: string;
}

/**
 * Modern squircle glass icon container paired with Phosphor Duotone icons.
 * Provides consistent geometry, lighting, and dark/light contrast across the app.
 */
export const IconBadge: React.FC<IconBadgeProps> = ({
  icon: Icon,
  tone = 'accent',
  size = 'md',
  weight = 'duotone',
  className = '',
}) => {
  const dims = SIZE_CLASSES[size];
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center shrink-0 border bg-gradient-to-br shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] transition-transform duration-200 ${dims.box} ${TONE_CLASSES[tone]} ${className}`}
    >
      <Icon size={dims.icon} weight={weight} />
    </span>
  );
};

// ─── Unified Activity Icon Mapping (Breaks Hub, Mood Coach, Stats) ────────────

export interface ActivityVisualMeta {
  icon: React.ComponentType<IconProps>;
  tone: IconTone;
}

export const ACTIVITY_ICON_META: Record<string, ActivityVisualMeta> = {
  // Core break tools
  'mood-check-in': { icon: Smiley, tone: 'pink' },
  '3-phase-breathing': { icon: Wind, tone: 'cyan' },
  'bubble-pop': { icon: GameController, tone: 'amber' },
  // Body & eye rest
  'desk-stretch': { icon: PersonArmsSpread, tone: 'violet' },
  'eye-rest': { icon: Eye, tone: 'sky' },
  'eye-rest-20-20-20': { icon: Eye, tone: 'sky' },
  'energizer': { icon: Lightning, tone: 'amber' },
  'walk-timer': { icon: Footprints, tone: 'emerald' },
  // Mindful / cognitive rest
  'grounding': { icon: FlowerLotus, tone: 'teal' },
  'grounding-54321': { icon: FlowerLotus, tone: 'teal' },
  'long-exhale': { icon: Wind, tone: 'cyan' },
  'long-exhale-breathing': { icon: Wind, tone: 'cyan' },
  'brain-dump': { icon: NotePencil, tone: 'indigo' },
  'gratitude-note': { icon: Heart, tone: 'rose' },
  'task-triage': { icon: ListChecks, tone: 'violet' },
  'kudos-note': { icon: PaperPlaneTilt, tone: 'sky' },
  // Other actions
  'log-water': { icon: Drop, tone: 'cyan' },
  'start-focus-session': { icon: Timer, tone: 'indigo' },
};

export function getActivityVisual(id: string): ActivityVisualMeta {
  return ACTIVITY_ICON_META[id] || { icon: Sparkle, tone: 'accent' };
}

// ─── Unified Company Reward Icon Mapping (Rewards Tab & HR Portal) ───────────

export function getRewardVisual(type: string, title: string = ''): ActivityVisualMeta {
  const t = (type || '').toUpperCase();
  const lower = (title || '').toLowerCase();

  if (lower.includes('coffee') || lower.includes('cafe') || lower.includes('tea')) {
    return { icon: Coffee, tone: 'amber' };
  }
  if (
    lower.includes('fitness') ||
    lower.includes('gym') ||
    lower.includes('health') ||
    lower.includes('wellness') ||
    lower.includes('sport')
  ) {
    return { icon: Barbell, tone: 'rose' };
  }
  if (lower.includes('time off') || lower.includes('pto') || lower.includes('leave') || lower.includes('vacation')) {
    return { icon: Island, tone: 'emerald' };
  }
  if (lower.includes('desk') || lower.includes('chair') || lower.includes('comfort') || lower.includes('ergonomic')) {
    return { icon: Armchair, tone: 'cyan' };
  }

  if (t === 'VOUCHER') return { icon: Ticket, tone: 'amber' };
  if (t === 'PERK') return { icon: Island, tone: 'emerald' };
  if (t === 'HARDWARE') return { icon: Armchair, tone: 'cyan' };
  if (t === 'BADGE') return { icon: Trophy, tone: 'violet' };
  return { icon: Gift, tone: 'amber' };
}
