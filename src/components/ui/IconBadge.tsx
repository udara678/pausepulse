import React from 'react';
import { FilledIcon, SolarIcon, AppIcon, FilledIconName, SolarIconName, IconTone, IconVariant } from './FilledIcon';

export type { FilledIconName, SolarIconName, IconTone, IconVariant };
export { FilledIcon, SolarIcon, AppIcon };

export type IconBadgeSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<IconBadgeSize, { box: string; icon: number }> = {
  xs: { box: 'w-7 h-7 rounded-lg', icon: 16 },
  sm: { box: 'w-8 h-8 rounded-xl', icon: 18 },
  md: { box: 'w-10 h-10 rounded-xl', icon: 21 },
  lg: { box: 'w-12 h-12 rounded-2xl', icon: 25 },
  xl: { box: 'w-14 h-14 rounded-2xl', icon: 30 },
};

export interface IconBadgeProps {
  name: FilledIconName;
  tone?: IconTone;
  variant?: IconVariant;
  size?: IconBadgeSize;
  className?: string;
}

/**
 * Apple VisionOS / Opal Tinted Glass Squircle housing a Solar Bold-Duotone icon.
 * Translucent color-matched glass surface with delicate top specular highlight
 * and luminous 2-layer glyph depth — zero harsh white or black cartoon outlines.
 */
export const IconBadge: React.FC<IconBadgeProps> = ({
  name,
  tone = 'indigo',
  variant = 'duotone',
  size = 'md',
  className = '',
}) => {
  const dims = SIZE_CLASSES[size];
  const tileToneClass =
    tone === 'current' || tone === 'muted' ? 'pp-icon-tone-slate' : `pp-icon-tone-${tone}`;

  return (
    <span
      aria-hidden="true"
      className={`pp-icon-tile ${tileToneClass} inline-flex items-center justify-center shrink-0 border transition-all duration-200 ${dims.box} ${className}`}
    >
      <FilledIcon name={name} tone={tone} variant={variant} size={dims.icon} />
    </span>
  );
};

// ─── Unified Visual Metadata (100% Unique — Zero Duplicates Across App) ───────

export interface VisualIconMeta {
  name: FilledIconName;
  tone: IconTone;
}

export const MOOD_ICON_META: Record<string, VisualIconMeta> = {
  'anxious': { name: 'anguished-face', tone: 'rose' },
  'physically-tired': { name: 'battery-empty', tone: 'orange' },
  'mentally-blocked': { name: 'brain', tone: 'violet' },
  'isolated': { name: 'people', tone: 'sky' },
  'overwhelmed': { name: 'layers', tone: 'amber' },
  'bored': { name: 'expressionless-face', tone: 'indigo' },
  'frustrated': { name: 'angry-face', tone: 'rose' },
  'eye-strain': { name: 'glasses-three', tone: 'cyan' },
  'feeling-good': { name: 'grinning-face-with-open-mouth', tone: 'emerald' },
};

export function getMoodVisual(moodId: string): VisualIconMeta {
  return MOOD_ICON_META[moodId] || { name: 'face-with-smiling-open-eyes', tone: 'accent' };
}

export const ACTIVITY_ICON_META: Record<string, VisualIconMeta> = {
  // Core break tools (each unique & consistent across Hub, Mood Coach, and Active Views)
  'mood-check-in': { name: 'face-with-smiling-open-eyes', tone: 'pink' },
  '3-phase-breathing': { name: 'whirlwind', tone: 'cyan' },
  'bubble-pop': { name: 'soap-bubble', tone: 'violet' },
  // Body & eye rest (each unique)
  'desk-stretch': { name: 'gymnastics', tone: 'violet' },
  'eye-rest': { name: 'eyes', tone: 'sky' },
  'eye-rest-20-20-20': { name: 'eyes', tone: 'sky' },
  'energizer': { name: 'lightning', tone: 'amber' },
  'walk-timer': { name: 'right-run', tone: 'emerald' },
  // Mindful / cognitive rest (each unique — distinct from Calm Breathing)
  'grounding': { name: 'lotus', tone: 'teal' },
  'grounding-54321': { name: 'lotus', tone: 'teal' },
  'long-exhale': { name: 'leaves-two', tone: 'emerald' },
  'long-exhale-breathing': { name: 'leaves-two', tone: 'emerald' },
  'brain-dump': { name: 'notebook-and-pen', tone: 'indigo' },
  'gratitude-note': { name: 'like', tone: 'rose' },
  'task-triage': { name: 'checklist', tone: 'violet' },
  'kudos-note': { name: 'message-sent', tone: 'sky' },
  // Direct actions
  'log-water': { name: 'water-level', tone: 'cyan' },
  'start-focus-session': { name: 'rocket-one', tone: 'indigo' },
};

export function getActivityVisual(id: string): VisualIconMeta {
  return ACTIVITY_ICON_META[id] || { name: 'star', tone: 'accent' };
}

// ─── Unified Company Reward Icon Mapping (Rewards Tab & HR Portal) ────────────

export function getRewardVisual(type: string, title: string = ''): VisualIconMeta {
  const t = (type || '').toUpperCase();
  const lower = (title || '').toLowerCase();

  if (lower.includes('coffee') || lower.includes('cafe') || lower.includes('tea')) {
    return { name: 'coffee-machine', tone: 'amber' };
  }
  if (
    lower.includes('fitness') ||
    lower.includes('gym') ||
    lower.includes('health') ||
    lower.includes('wellness') ||
    lower.includes('sport')
  ) {
    return { name: 'sport', tone: 'rose' };
  }
  if (lower.includes('time off') || lower.includes('pto') || lower.includes('leave') || lower.includes('vacation')) {
    return { name: 'beach-umbrella', tone: 'emerald' };
  }
  if (lower.includes('desk') || lower.includes('chair') || lower.includes('comfort') || lower.includes('ergonomic')) {
    return { name: 'chair-one', tone: 'cyan' };
  }

  if (t === 'VOUCHER') return { name: 'ticket', tone: 'amber' };
  if (t === 'PERK') return { name: 'beach-umbrella', tone: 'emerald' };
  if (t === 'HARDWARE') return { name: 'chair-one', tone: 'cyan' };
  if (t === 'BADGE') return { name: 'gold-medal', tone: 'violet' };
  return { name: 'gift-box', tone: 'pink' };
}
