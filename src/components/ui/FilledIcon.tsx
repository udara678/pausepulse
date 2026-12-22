import React from 'react';
import { SOLAR_ICONS, SolarIconName } from './filledLineIconData';

export type { SolarIconName };
export type FilledIconName = SolarIconName;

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
  | 'slate'
  | 'current'
  | 'muted';

export type IconVariant = 'duotone' | 'linear';

export interface FilledIconProps {
  name: SolarIconName;
  tone?: IconTone;
  variant?: IconVariant;
  size?: number;
  className?: string;
}

/**
 * Unified Solar 24x24 SVG Icon renderer (Opal / Apple VisionOS Glass Duotone + Linear).
 *
 * - `variant="duotone"` (default): luminous 2-layer translucent glass depth
 *   for active navigation, stat cards, and feature badges.
 * - `variant="linear"`: crisp 1.5px rounded geometric monochrome outline
 *   for inactive navigation, toolbars, and utility controls.
 * - `tone="current"`: inherits parent text color cleanly (ideal inside pills & buttons).
 */
export const FilledIcon: React.FC<FilledIconProps> = ({
  name,
  tone = 'indigo',
  variant = 'duotone',
  size = 20,
  className = '',
}) => {
  const pair = SOLAR_ICONS[name];
  if (!pair) return null;

  const body = variant === 'linear' ? pair.linear : pair.duotone;
  const toneClass =
    tone === 'current'
      ? 'pp-icon-current'
      : tone === 'muted'
      ? 'pp-icon-muted'
      : `pp-icon-tone-${tone}`;

  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={`pp-icon ${toneClass} shrink-0 inline-block select-none ${className}`}
      dangerouslySetInnerHTML={{ __html: body }}
    />
  );
};

export const SolarIcon = FilledIcon;
export const AppIcon = FilledIcon;
