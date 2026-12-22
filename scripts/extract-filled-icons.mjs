import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const solar = require('@iconify-json/solar/icons.json');

/**
 * Unified Apple VisionOS / Opal Glass Duotone + Linear icon registry
 * extracted from the Solar Icon Set (CC-BY 4.0 / Apache-compatible Iconify pack,
 * 24x24 geometric grid, 1.5px rounded Linear strokes + 2-layer Bold-Duotone glass depth).
 *
 * Every semantic entry maps 1:1 to a unique Solar icon (zero duplicates across tabs,
 * moods, activities, metrics, and rewards) and includes BOTH:
 *   - `duotone`: luminous 2-layer translucent glass depth (active states, badges, stat cards)
 *   - `linear`:  crisp 1.5px monochrome outline (inactive navigation, toolbars, buttons)
 */
const ICON_MAP = {
  // ── Sidebar & Primary Navigation (100% unique, matches Tab Headers 1:1) ──
  'home': 'home-2',
  'tea-drink': 'cup-hot',
  'calendar-thirty-two': 'calendar-minimalistic',
  'platte': 'palette-round',
  'chart-histogram-two': 'chart-2',
  'gift': 'gift',
  'setting-two': 'settings',
  'user': 'user-circle',
  'building-four': 'buildings-2',

  // ── Timer Mode Pills (Focus / Break / Lunch) ──
  'target': 'target',
  'chopsticks-fork': 'fork-knife',

  // ── 9 Mood Check-In States (9 unique, never shared with activities) ──
  'anguished-face': 'confounded-circle',
  'battery-empty': 'battery-low',
  'brain': 'brain',
  'people': 'users-group-rounded',
  'layers': 'layers',
  'expressionless-face': 'expressionless-circle',
  'angry-face': 'sad-circle',
  'glasses-three': 'glasses',
  'grinning-face-with-open-mouth': 'emoji-funny-circle',

  // ── 15 Break Tools & Activities (15 unique, never shared with moods) ──
  'face-with-smiling-open-eyes': 'smile-circle',
  'whirlwind': 'wind',
  'soap-bubble': 'planet-3',
  'gymnastics': 'stretching-round',
  'eyes': 'eye',
  'lightning': 'bolt',
  'right-run': 'running-round',
  'lotus': 'meditation-round',
  'leaves-two': 'leaf',
  'notebook-and-pen': 'notebook-minimalistic',
  'like': 'heart',
  'checklist': 'checklist-minimalistic',
  'message-sent': 'plain',
  'water-level': 'waterdrop',
  'rocket-one': 'rocket-2',

  // ── Grounding 5-Senses Extras ──
  'palm': 'hand',
  'leaves-one': 'cloud-sun-2',

  // ── Breaks Hub, Milestones, Rewards & Gamification ──
  'sofa-two': 'armchair-2',
  'coffee-machine': 'tea-cup',
  'beach-umbrella': 'umbrella',
  'chair-one': 'chair-2',
  'sport': 'dumbbell-large',
  'ticket': 'ticket-star',
  'gold-medal': 'medal-ribbons-star',
  'gift-box': 'box',
  'trophy': 'cup-star',
  'hourglass-full': 'hourglass-line',
  'stopwatch': 'stopwatch',
  'five-star-badge': 'star-shine',

  // ── Analytics & Time-of-Day ──
  'fire': 'fire',
  'sun-one': 'sunrise',
  'sunset': 'sunset',
  'sleep': 'moon-sleep',

  // ── Calendar & Orb Mixer ──
  'globe': 'globe',
  'notebook-one': 'notes-minimalistic',

  // ── Settings Sections & Theme Modes ──
  'alarm-clock': 'alarm',
  'bottle-one': 'bottle',
  'volume-notice': 'volume-loud',
  'desk-lamp-one': 'lamp',
  'moon': 'moon',
  'brightness': 'sun-2',
  'star': 'star',
  'laptop': 'laptop-minimalistic',
  'protect': 'shield-check',
  'clear': 'broom',
  'info': 'info-circle',

  // ── Modals, Notices & Helper Badges ──
  'crown-three': 'crown-star',
  'lock': 'lock-keyhole',
  'key': 'key-minimalistic-2',
  'bookmark-one': 'bookmark',
  'caution': 'danger-triangle',
  'time': 'clock-circle',
  'helpcenter': 'heart-pulse-2',
  'bubble-chart': 'stars-minimalistic',
  'aiming': 'compass',
  'check-one': 'check-circle',
  'music': 'music-note-2',

  // ── Admin / HR Portal ──
  'shield': 'shield-star',
  'every-user': 'users-group-two-rounded',
  'trend-two': 'graph-up',
  'computer': 'monitor',
  'love-and-help': 'hand-heart',

  // ── Unified Solar UI Controls (Topbar, Sidebar, Buttons, Sliders) ──
  'ui-play': 'play',
  'ui-pause': 'pause',
  'ui-restart': 'restart',
  'ui-volume-on': 'volume-loud',
  'ui-volume-off': 'volume-cross',
  'ui-chevron-left': 'alt-arrow-left',
  'ui-chevron-right': 'alt-arrow-right',
  'ui-chevron-up': 'alt-arrow-up',
  'ui-chevron-down': 'alt-arrow-down',
  'ui-arrow-left': 'arrow-left',
  'ui-arrow-right': 'arrow-right',
  'ui-arrow-up-right': 'arrow-right-up',
  'ui-sliders': 'tuning-2',
  'ui-close': 'close-circle',
  'ui-sparkles': 'stars',
  'ui-pulse': 'soundwave',
  'ui-calendar-range': 'calendar-date',
  'ui-plus': 'add-circle',
  'ui-trash': 'trash-bin-minimalistic',
  'ui-copy': 'copy',
  'ui-bell': 'bell',
};

function normalizeDuotone(raw) {
  return raw.replace(/opacity="(?:0?\.5)"/g, 'opacity="var(--pp-icon-duo-opacity, 0.42)"');
}

function normalizeLinear(raw) {
  return raw;
}

const missing = [];
const semanticSeen = new Map();
const entries = {};

for (const [key, solarBase] of Object.entries(ICON_MAP)) {
  if (!key.startsWith('ui-')) {
    if (semanticSeen.has(solarBase)) {
      console.error(`Duplicate semantic Solar icon "${solarBase}" mapped to both "${semanticSeen.get(solarBase)}" and "${key}"`);
      process.exit(1);
    }
    semanticSeen.set(solarBase, key);
  }

  const duoIcon = solar.icons[`${solarBase}-bold-duotone`];
  const linIcon = solar.icons[`${solarBase}-linear`];
  if (!duoIcon?.body) missing.push(`${key} -> ${solarBase}-bold-duotone`);
  if (!linIcon?.body) missing.push(`${key} -> ${solarBase}-linear`);
  if (!duoIcon?.body || !linIcon?.body) continue;

  entries[key] = {
    duotone: normalizeDuotone(duoIcon.body),
    linear: normalizeLinear(linIcon.body),
  };
}

if (missing.length > 0) {
  console.error('Missing Solar icons:', missing);
  process.exit(1);
}

const outPath = path.resolve(process.cwd(), 'src/components/ui/filledLineIconData.ts');
const content = `// AUTO-GENERATED by scripts/extract-filled-icons.mjs from @iconify-json/solar (24x24 grid)
// Do not edit manually; re-run \`node scripts/extract-filled-icons.mjs\` to update.

export interface SolarIconPair {
  readonly duotone: string;
  readonly linear: string;
}

export const SOLAR_ICONS = ${JSON.stringify(entries, null, 2)} as const;

export type SolarIconName = keyof typeof SOLAR_ICONS;
export type FilledIconName = SolarIconName;
`;

fs.writeFileSync(outPath, content, 'utf8');
console.log(
  `Extracted ${Object.keys(entries).length} Solar Linear + Bold-Duotone icon pairs (${semanticSeen.size} unique semantic + ${Object.keys(entries).length - semanticSeen.size} UI controls) to ${outPath} (${(content.length / 1024).toFixed(1)} KB)`
);
