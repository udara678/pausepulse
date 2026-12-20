import React from 'react';
import { FILLED_LINE_ICONS, FilledIconName } from './filledLineIconData';

export type { FilledIconName };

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

export interface FilledIconProps {
  name: FilledIconName;
  tone?: IconTone;
  size?: number;
  className?: string;
}

/**
 * Unified Filled Line SVG icon renderer (IconPark 48x48 4px rounded-stroke grid).
 * Automatically adapts outer stroke & vibrant solid fills to Dark and Light themes.
 */
export const FilledIcon: React.FC<FilledIconProps> = ({
  name,
  tone = 'indigo',
  size = 20,
  className = '',
}) => {
  const body = FILLED_LINE_ICONS[name];
  if (!body) return null;

  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={`pp-fl-icon pp-fl-tone-${tone} shrink-0 inline-block select-none ${className}`}
      dangerouslySetInnerHTML={{ __html: body }}
    />
  );
};
