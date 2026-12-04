import React, { useState } from 'react';
import { Palette, RotateCcw, Sparkles, ChevronDown, ChevronUp, Sliders } from 'lucide-react';
import { AppTheme } from '../types';

export interface SuitableColorPreset {
  id: string;
  name: string;
  hue: number;
  glow: number;
  saturation: number;
  hex: string;
  description: string;
}

// 8 scientifically curated color palettes for focus, mindfulness, and alertness
export const SUITABLE_COLOR_PRESETS: SuitableColorPreset[] = [
  {
    id: 'cosmic-violet',
    name: 'Cosmic Violet',
    hue: 0,
    glow: 1.0,
    saturation: 1.0,
    hex: '#8b5cf6',
    description: 'Deep focus, creativity & high mental clarity (Default)',
  },
  {
    id: 'electric-magenta',
    name: 'Neon Fuchsia',
    hue: 45,
    glow: 1.1,
    saturation: 1.1,
    hex: '#d946ef',
    description: 'Vibrant spirit, playfulness & mental stimulation',
  },
  {
    id: 'sunset-coral',
    name: 'Sunset Coral',
    hue: 90,
    glow: 1.05,
    saturation: 1.15,
    hex: '#ef4444',
    description: 'Warm drive, motivated energy & evening comfort',
  },
  {
    id: 'solar-amber',
    name: 'Solar Amber',
    hue: 140,
    glow: 1.1,
    saturation: 1.1,
    hex: '#f59e0b',
    description: 'Warm optimism, natural daylight & joyful vitality',
  },
  {
    id: 'aurora-lime',
    name: 'Aurora Lime',
    hue: 180,
    glow: 1.0,
    saturation: 1.0,
    hex: '#84cc16',
    description: 'Crisp renewal, eye refresh & light energy',
  },
  {
    id: 'emerald-zen',
    name: 'Emerald Zen',
    hue: 220,
    glow: 1.0,
    saturation: 1.05,
    hex: '#10b981',
    description: 'Stress alleviation, balanced calm & restorative pace',
  },
  {
    id: 'cyber-cyan',
    name: 'Cyber Cyan',
    hue: 270,
    glow: 1.05,
    saturation: 1.0,
    hex: '#06b6d4',
    description: 'Cool alertness, eye strain relief & calm clarity',
  },
  {
    id: 'royal-sapphire',
    name: 'Royal Sapphire',
    hue: 315,
    glow: 1.0,
    saturation: 1.0,
    hex: '#3b82f6',
    description: 'Deep cognitive flow & distraction-free immersion',
  },
];

// Exact Rodrigues color rotation matching the Energy Orb GLSL shader
export function getOrbColorPreview(hueDeg: number, saturation = 1.0): string {
  const rad = (hueDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const invSqrt3 = 1 / Math.sqrt(3);
  const axis = [invSqrt3, invSqrt3, invSqrt3];

  const base = [0.48, 0.44, 1.0];
  const lum = 0.2126 * base[0] + 0.7152 * base[1] + 0.0722 * base[2];
  const satColor = [
    lum + (base[0] - lum) * saturation,
    lum + (base[1] - lum) * saturation,
    lum + (base[2] - lum) * saturation,
  ];

  const dot = axis[0] * satColor[0] + axis[1] * satColor[1] + axis[2] * satColor[2];
  const cross = [
    axis[1] * satColor[2] - axis[2] * satColor[1],
    axis[2] * satColor[0] - axis[0] * satColor[2],
    axis[0] * satColor[1] - axis[1] * satColor[0],
  ];

  const r = Math.min(255, Math.max(0, Math.round((satColor[0] * cosA + cross[0] * sinA + axis[0] * dot * (1 - cosA)) * 255)));
  const g = Math.min(255, Math.max(0, Math.round((satColor[1] * cosA + cross[1] * sinA + axis[1] * dot * (1 - cosA)) * 255)));
  const b = Math.min(255, Math.max(0, Math.round((satColor[2] * cosA + cross[2] * sinA + axis[2] * dot * (1 - cosA)) * 255)));

  return `rgb(${r}, ${g}, ${b})`;
}

// Computes dynamic theme styling matching the active Orb color
export function getDynamicThemeTokens(hueDeg: number, saturation = 1.0, isDark = true) {
  const rad = (hueDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const invSqrt3 = 1 / Math.sqrt(3);
  const axis = [invSqrt3, invSqrt3, invSqrt3];

  const base = [0.48, 0.44, 1.0];
  const lum = 0.2126 * base[0] + 0.7152 * base[1] + 0.0722 * base[2];
  const satColor = [
    lum + (base[0] - lum) * saturation,
    lum + (base[1] - lum) * saturation,
    lum + (base[2] - lum) * saturation,
  ];

  const dot = axis[0] * satColor[0] + axis[1] * satColor[1] + axis[2] * satColor[2];
  const cross = [
    axis[1] * satColor[2] - axis[2] * satColor[1],
    axis[2] * satColor[0] - axis[0] * satColor[2],
    axis[0] * satColor[1] - axis[1] * satColor[0],
  ];

  const r = Math.min(255, Math.max(0, Math.round((satColor[0] * cosA + cross[0] * sinA + axis[0] * dot * (1 - cosA)) * 255)));
  const g = Math.min(255, Math.max(0, Math.round((satColor[1] * cosA + cross[1] * sinA + axis[1] * dot * (1 - cosA)) * 255)));
  const b = Math.min(255, Math.max(0, Math.round((satColor[2] * cosA + cross[2] * sinA + axis[2] * dot * (1 - cosA)) * 255)));

  // Calculate perceived luminance to ensure WCAG compliant text contrast
  const perceivedLuminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const accentContrast = perceivedLuminance > 0.55 ? '#090812' : '#ffffff';

  // Lighter & darker harmonic variants for glowing timer ring gradients
  const rLighter = Math.min(255, Math.round(r + (255 - r) * 0.45));
  const gLighter = Math.min(255, Math.round(g + (255 - g) * 0.45));
  const bLighter = Math.min(255, Math.round(b + (255 - b) * 0.45));

  const rDeeper = Math.round(r * 0.7);
  const gDeeper = Math.round(g * 0.7);
  const bDeeper = Math.round(b * 0.7);

  if (isDark) {
    return {
      accent: `rgb(${r}, ${g}, ${b})`,
      accentContrast,
      accentGlow: `rgba(${r}, ${g}, ${b}, 0.55)`,
      border: `rgba(${r}, ${g}, ${b}, 0.28)`,
      focus: `rgb(${r}, ${g}, ${b})`,
      timerStart: `rgb(${rDeeper}, ${gDeeper}, ${bDeeper})`,
      timerMid: `rgb(${r}, ${g}, ${b})`,
      timerEnd: `rgb(${rLighter}, ${gLighter}, ${bLighter})`,
      surface: `rgba(${Math.round(r * 0.08 + 10)}, ${Math.round(g * 0.08 + 8)}, ${Math.round(b * 0.08 + 22)}, 0.82)`,
      surface2: `rgba(${Math.round(r * 0.14 + 16)}, ${Math.round(g * 0.14 + 14)}, ${Math.round(b * 0.14 + 32)}, 0.92)`,
      surfaceSolid: '#130f24',
      surfaceCard: '#151128',
      text: '#f8fafc',
      textMuted: '#94a3b8',
      skyGradient: `radial-gradient(ellipse at 50% 25%, rgba(${r}, ${g}, ${b}, 0.22) 0%, rgba(9, 8, 18, 0.98) 75%)`,
      bg: '#090812',
    };
  } else {
    // Light theme: dynamically derive a gentle daytime ambient tint from the chosen hue!
    const dr = Math.round(r * 0.78);
    const dg = Math.round(g * 0.78);
    const db = Math.round(b * 0.78);
    const lightPerceivedLum = (0.299 * dr + 0.587 * dg + 0.114 * db) / 255;
    const lightAccentContrast = lightPerceivedLum > 0.56 ? '#090812' : '#ffffff';

    // Dynamic background wash matching the active orb color (~8% tint into crisp white):
    const bgR = Math.round(255 - (255 - r) * 0.08);
    const bgG = Math.round(255 - (255 - g) * 0.08);
    const bgB = Math.round(255 - (255 - b) * 0.08);
    const bgWash = `rgb(${bgR}, ${bgG}, ${bgB})`;

    // Vibrant daytime ambient sky gradient centered on the 3D Orb:
    const skyGrad = `radial-gradient(ellipse at 50% 35%, rgba(${r}, ${g}, ${b}, 0.28) 0%, rgba(${r}, ${g}, ${b}, 0.12) 40%, rgba(${bgR}, ${bgG}, ${bgB}, 0.65) 70%, rgb(${bgR}, ${bgG}, ${bgB}) 100%)`;

    return {
      accent: `rgb(${dr}, ${dg}, ${db})`,
      accentContrast: lightAccentContrast,
      accentGlow: `rgba(${dr}, ${dg}, ${db}, 0.40)`,
      border: `rgba(${r}, ${g}, ${b}, 0.22)`,
      focus: `rgb(${dr}, ${dg}, ${db})`,
      timerStart: `rgb(${dr}, ${dg}, ${db})`,
      timerMid: `rgb(${r}, ${g}, ${b})`,
      timerEnd: `rgb(${rLighter}, ${gLighter}, ${bLighter})`,
      surface: `rgba(255, 255, 255, 0.90)`,
      surface2: `rgba(${Math.round(255 - (255 - r) * 0.04)}, ${Math.round(255 - (255 - g) * 0.04)}, ${Math.round(255 - (255 - b) * 0.04)}, 0.96)`,
      surfaceSolid: '#ffffff',
      surfaceCard: '#ffffff',
      text: '#0f172a',
      textMuted: '#475569',
      skyGradient: skyGrad,
      bg: bgWash,
    };
  }
}

interface BackgroundColorMixerProps {
  hue: number;
  saturation: number;
  glow: number;
  theme: AppTheme;
  onChange: (updates: { hue?: number; saturation?: number; glow?: number }) => void;
  onReset?: () => void;
  className?: string;
}

function rgbWithAlpha(rgbStr: string, alpha: number): string {
  const m = rgbStr.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
  if (!m) return rgbStr;
  return `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${alpha})`;
}

export const BackgroundColorMixer: React.FC<BackgroundColorMixerProps> = ({
  hue,
  saturation,
  glow,
  theme,
  onChange,
  onReset,
  className = '',
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);

  const isLight = theme === 'light';
  const currentColorRgb = getOrbColorPreview(hue, saturation);
  const displayAccentColor = isLight ? 'var(--accent)' : currentColorRgb;
  const matchingPreset = SUITABLE_COLOR_PRESETS.find(p => Math.abs(p.hue - hue) <= 10);
  const activeColorName = matchingPreset ? matchingPreset.name : `Custom (${Math.round(hue)}°)`;

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newHue = parseFloat(e.target.value);
    onChange({ hue: newHue });
  };

  const handleSelectPreset = (preset: SuitableColorPreset) => {
    onChange({
      hue: preset.hue,
      glow: preset.glow,
      saturation: preset.saturation,
    });
  };

  const handleResetToDefault = () => {
    if (onReset) {
      onReset();
    } else {
      onChange({ hue: 0, glow: 1.0, saturation: 1.0 });
    }
  };

  return (
    <div
      className={`w-full glass-panel rounded-2xl p-3 border border-[var(--border)] shadow-lg backdrop-blur-xl transition-all duration-300 ${className}`}
      style={{
        boxShadow: `0 8px 32px -8px ${rgbWithAlpha(currentColorRgb, 0.2)}, 0 0 0 1px ${rgbWithAlpha(currentColorRgb, 0.14)}`,
      }}
    >
      {/* ── Header Row ── */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center space-x-2 min-w-0">
          <div
            className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-300 shadow-sm"
            style={{
              backgroundColor: rgbWithAlpha(currentColorRgb, 0.16),
              color: displayAccentColor,
              boxShadow: `0 0 12px ${rgbWithAlpha(currentColorRgb, 0.35)}`,
            }}
          >
            <Palette className="w-3.5 h-3.5" />
          </div>

          <div className="flex items-center space-x-2 min-w-0">
            <span className="text-xs font-bold text-[var(--text)] tracking-tight">
              Orb Ambient Mixer
            </span>
            <span
              className="text-[10px] font-extrabold px-2 py-0.5 rounded-full border transition-all duration-300 flex items-center gap-1 shrink-0"
              style={{
                backgroundColor: rgbWithAlpha(currentColorRgb, isLight ? 0.14 : 0.16),
                borderColor: rgbWithAlpha(currentColorRgb, 0.38),
                color: isLight ? 'var(--text)' : currentColorRgb,
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full inline-block animate-pulse"
                style={{ backgroundColor: currentColorRgb }}
              />
              {activeColorName}
            </span>
          </div>
        </div>

        {/* Right Action Buttons */}
        <div className="flex items-center space-x-1 shrink-0">
          {hue !== 0 && (
            <button
              type="button"
              onClick={handleResetToDefault}
              className="px-2 py-1 rounded-lg text-[10px] font-bold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors flex items-center gap-1 cursor-pointer"
              title="Reset to Cosmic Violet default"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={`p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer ${
              showAdvanced ? 'bg-[var(--surface-2)] text-[var(--accent)]' : 'hover:bg-[var(--surface-2)]'
            }`}
            title="Fine-tune Glow & Saturation"
          >
            <Sliders className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
            title={isExpanded ? 'Collapse Mixer Bar' : 'Expand Mixer Bar'}
          >
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* ── Expandable Body ── */}
      {isExpanded && (
        <div className="mt-2.5 space-y-2.5 pt-2 border-t border-[var(--border)]/60 animate-in fade-in duration-200">
          {/* Preset Swatches Row */}
          <div>
            <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)] font-medium mb-1.5">
              <span>Curated Suitable Tones:</span>
              <span className="font-mono">{Math.round(hue)}°</span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {SUITABLE_COLOR_PRESETS.map((preset) => {
                const isSelected = matchingPreset?.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`group relative p-1 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--surface-2)] shadow-xs scale-105 ring-1'
                        : 'hover:bg-[var(--surface-2)]/60 hover:scale-102 opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      borderColor: isSelected ? preset.hex : 'transparent',
                      // @ts-ignore
                      '--tw-ring-color': isSelected ? `${preset.hex}80` : 'transparent',
                    }}
                    title={`${preset.name}: ${preset.description}`}
                  >
                    <div
                      className="w-5 h-5 rounded-full transition-transform duration-200 shadow-sm"
                      style={{
                        backgroundColor: preset.hex,
                        boxShadow: isSelected ? `0 0 10px ${preset.hex}` : `0 0 4px ${preset.hex}60`,
                      }}
                    />
                    <span className="text-[9px] font-bold text-[var(--text)] mt-1 truncate max-w-full text-center tracking-tighter">
                      {preset.name.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Continuous Spectrum Mixer Slider Bar */}
          <div className="pt-0.5">
            <div className="relative flex items-center">
              <input
                type="range"
                aria-label="Orb ambient hue"
                min="0"
                max="360"
                step="1"
                value={hue}
                onChange={handleSliderChange}
                className="hue-slider w-full h-3 rounded-full appearance-none cursor-pointer transition-all focus:outline-hidden"
                style={{
                  ['--hue-thumb-color' as string]: currentColorRgb,
                  background:
                    'linear-gradient(to right, rgb(122,112,255) 0%, rgb(215,70,235) 12%, rgb(239,68,68) 25%, rgb(245,158,11) 39%, rgb(132,204,22) 50%, rgb(16,185,129) 61%, rgb(6,182,212) 75%, rgb(59,130,246) 88%, rgb(122,112,255) 100%)',
                  boxShadow: `0 0 12px ${rgbWithAlpha(currentColorRgb, 0.27)} inset`,
                }}
              />
            </div>
          </div>

          {/* Advanced Fine-Tuning: Glow & Saturation */}
          {showAdvanced && (
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--border)]/40 text-[10px]">
              <div>
                <div className="flex justify-between text-[var(--text-muted)] font-bold mb-1">
                  <span>Orb Glow Intensity</span>
                  <span>{glow.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  aria-label="Orb glow intensity"
                  min="0.5"
                  max="1.8"
                  step="0.1"
                  value={glow}
                  onChange={(e) => onChange({ glow: parseFloat(e.target.value) })}
                  className="w-full h-1.5 bg-[var(--track-bg)] rounded-lg appearance-none cursor-pointer accent-[var(--accent)]"
                />
              </div>

              <div>
                <div className="flex justify-between text-[var(--text-muted)] font-bold mb-1">
                  <span>Color Saturation</span>
                  <span>{saturation.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  aria-label="Orb color saturation"
                  min="0.3"
                  max="1.8"
                  step="0.1"
                  value={saturation}
                  onChange={(e) => onChange({ saturation: parseFloat(e.target.value) })}
                  className="w-full h-1.5 bg-[var(--track-bg)] rounded-lg appearance-none cursor-pointer accent-[var(--accent)]"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
