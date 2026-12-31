import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  ArrowSquareOut,
  UploadSimple,
  MusicNotes,
  Trash,
} from '@phosphor-icons/react';
import { Settings, AppTheme, SoundTone } from '../types';
import { IconBadge, FilledIcon, SolarIcon, IconTone } from './ui/IconBadge';
import { FilledIconName } from './ui/FilledIcon';
import { LegalModal } from './LegalModal';
import { UserGuideModal } from './UserGuideModal';
import { LEGAL_INFO, LegalDocId } from '../config/legal';
import { ToggleSwitch } from './common/ToggleSwitch';
import { soundEngine } from '../utils/audio';
import { BackgroundColorMixer, SUITABLE_COLOR_PRESETS } from './BackgroundColorMixer';

interface SettingsTabProps {
  settings: Settings;
  orbConfig: { hue: number; saturation: number; glow: number };
  onSaveSettings: (newSettings: Settings) => void;
  onOrbConfigChange: (updates: { hue?: number; saturation?: number; glow?: number }) => void;
  onOrbReset: () => void;
  onOpenOrbMixer?: () => void;
  onPreviewEyeShield?: () => void;
  onPreviewPostureNudge?: () => void;
}

type SettingsTopicId = 'timers' | 'eyeShield' | 'water' | 'sounds' | 'appearance' | 'rules' | 'about';

const TONE_LABELS: Record<SoundTone, string> = {
  chime: 'Gentle Chime',
  zen: 'Zen Bowl',
  bell: 'Soft Bell',
  marimba: 'Warm Marimba',
  splash: 'Gentle Splash',
  digital: 'Digital Beep',
  custom: 'Custom Audio',
};

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  orbConfig,
  onSaveSettings,
  onOrbConfigChange,
  onOrbReset,
  onOpenOrbMixer,
  onPreviewEyeShield,
  onPreviewPostureNudge,
}) => {
  const [isSystemDark, setIsSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setIsSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const effectiveTheme: AppTheme =
    settings.theme === 'system'
      ? isSystemDark
        ? 'dark'
        : 'light'
      : settings.theme === 'light'
      ? 'light'
      : 'dark';

  const [activeTopic, setActiveTopic] = useState<SettingsTopicId>('timers');
  const [savedFeedback, setSavedFeedback] = useState<boolean>(false);
  const [audioUploadError, setAudioUploadError] = useState<string | null>(null);
  const [legalDocOpen, setLegalDocOpen] = useState<LegalDocId | null>(null);
  const [userGuideOpen, setUserGuideOpen] = useState(false);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  const triggerSaved = () => {
    setSavedFeedback(true);
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    savedTimerRef.current = setTimeout(() => setSavedFeedback(false), 2000);
  };

  const updateSetting = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    const updated = { ...settings, [key]: value };
    onSaveSettings(updated);
    triggerSaved();
  };

  const handleTestSound = () => {
    soundEngine.playTone(settings.selectedTone, settings.customSoundUrl);
  };

  const handleResetAllDefaults = () => {
    const defaults: Settings = {
      hydrationIntervalMins: 60,
      breakIntervalMins: 25,
      breakDurationMins: 3,
      lunchBreakMins: 45,
      eyeRestIntervalMins: 20,
      eyeRestOverlayEnabled: true,
      smartCallPauseEnabled: true,
      postureNudgesEnabled: true,
      soundEnabled: true,
      strictMode: false,
      autoMuteInMeetings: true,
      waterTargetMl: 2000,
      selectedTone: 'chime',
      theme: 'dark',
      reduceMotion: false,
      orbHue: 0,
      orbSaturation: 1.0,
      orbGlow: 1.0,
      eapHelplineUrl: settings.eapHelplineUrl, // Preserve HR-configured helpline
    };
    onSaveSettings(defaults);
    onOrbReset();
    triggerSaved();
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const MAX_AUDIO_BYTES = 1.5 * 1024 * 1024; // 1.5 MB safe limit for localStorage
    if (file.size > MAX_AUDIO_BYTES) {
      setAudioUploadError('Audio file must be under 1.5 MB to save reliably.');
      e.target.value = '';
      return;
    }

    setAudioUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const updated = {
        ...settings,
        selectedTone: 'custom' as SoundTone,
        customSoundUrl: dataUrl,
        customSoundName: file.name,
      };
      onSaveSettings(updated);
      triggerSaved();
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveCustomAudio = () => {
    const updated = {
      ...settings,
      selectedTone: 'chime' as SoundTone,
      customSoundUrl: undefined,
      customSoundName: undefined,
    };
    onSaveSettings(updated);
    triggerSaved();
  };

  const matchingColorPreset = SUITABLE_COLOR_PRESETS.find((p) => Math.abs(p.hue - orbConfig.hue) <= 10);
  const activeColorName = matchingColorPreset ? matchingColorPreset.name : 'Custom';
  const themeLabel =
    settings.theme === 'system' ? 'System' : settings.theme === 'light' ? 'Light' : 'Dark';

  const topics: {
    id: SettingsTopicId;
    title: string;
    summary: string;
    icon: FilledIconName;
    tone: IconTone;
  }[] = [
    {
      id: 'timers',
      title: 'Timers & Breaks',
      summary: `${settings.breakIntervalMins}m · ${settings.breakDurationMins}m · ${settings.lunchBreakMins}m`,
      icon: 'alarm-clock',
      tone: 'indigo',
    },
    {
      id: 'eyeShield',
      title: 'Eye-Rest Shield',
      summary:
        (settings.eyeRestOverlayEnabled ?? true)
          ? `Every ${settings.eyeRestIntervalMins || 20}m · ${(settings.smartCallPauseEnabled ?? true) ? 'Call-safe' : 'On'}`
          : 'Overlay off',
      icon: 'eyes',
      tone: 'cyan',
    },
    {
      id: 'water',
      title: 'Daily Water',
      summary: `${settings.waterTargetMl} ml · every ${settings.hydrationIntervalMins || 60}m`,
      icon: 'bottle-one',
      tone: 'cyan',
    },
    {
      id: 'sounds',
      title: 'Sounds & Alerts',
      summary: settings.soundEnabled ? TONE_LABELS[settings.selectedTone] || 'Sound On' : 'Muted',
      icon: 'volume-notice',
      tone: 'violet',
    },
    {
      id: 'appearance',
      title: 'Theme & Colors',
      summary: `${themeLabel} · ${activeColorName}`,
      icon: 'platte',
      tone: 'pink',
    },
    {
      id: 'rules',
      title: 'Break Rules & Support',
      summary: settings.strictMode ? 'Strict mode on' : 'Flexible breaks',
      icon: 'protect',
      tone: 'rose',
    },
    {
      id: 'about',
      title: 'About & Guide',
      summary: 'v1.0.0 · Guide & Policies',
      icon: 'info',
      tone: 'sky',
    },
  ];

  return (
    <div className="relative z-10 w-full max-w-[1380px] mx-auto space-y-5 pb-8">
      {/* ── Wide Top Header ── */}
      <div className="flex items-center justify-between gap-4 glass-panel px-5 py-4 rounded-3xl border border-[var(--border)] shadow-md">
        <div className="flex items-center space-x-3.5 min-w-0">
          <IconBadge name="setting-two" tone="slate" size="md" />
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-[var(--text)] flex items-center gap-2.5">
              <span>Settings</span>
              {savedFeedback && (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1 animate-in fade-in">
                  <SolarIcon name="check-one" tone="current" variant="duotone" size={13} /> Saved
                </span>
              )}
            </h1>
            <p className="text-xs text-[var(--text-muted)] truncate">
              Pick a topic on the left to adjust your PausePulse preferences
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetAllDefaults}
          className="px-3.5 py-2 rounded-xl border border-[var(--border)] glass-pill text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
          title="Reset all settings to default"
        >
          <SolarIcon name="ui-restart" tone="current" variant="linear" size={14} />
          <span className="hidden sm:inline">Reset Defaults</span>
        </button>
      </div>

      {/* ── Wide 2-Pane Split Layout: Left Main Topics + Right Selected Topic Settings ── */}
      <div className="grid grid-cols-1 md:grid-cols-[272px_minmax(0,1fr)] gap-5 items-start">
        {/* LEFT PANE: Main Topics Navigation */}
        <nav
          aria-label="Settings topics"
          className="glass-panel p-3 rounded-3xl border border-[var(--border)] shadow-md space-y-1.5"
        >
          <div className="px-3 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Topics
          </div>
          {topics.map((topic) => {
            const isActive = activeTopic === topic.id;
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => setActiveTopic(topic.id)}
                aria-current={isActive ? 'true' : undefined}
                className={`relative w-full p-2.5 rounded-2xl border text-left flex items-center justify-between gap-2.5 transition-all cursor-pointer group ${
                  isActive
                    ? 'bg-[var(--accent)]/15 border-[var(--accent)]/35 shadow-xs'
                    : 'border-transparent hover:bg-[var(--surface-2)]/75'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-7 rounded-r-full bg-[var(--accent)]"
                  />
                )}
                <div className="flex items-center gap-3 min-w-0">
                  <IconBadge name={topic.icon} tone={topic.tone} size="xs" />
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-bold truncate ${
                        isActive ? 'text-[var(--accent)]' : 'text-[var(--text)]'
                      }`}
                    >
                      {topic.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate tabular-nums">
                      {topic.summary}
                    </div>
                  </div>
                </div>
                <SolarIcon
                  name="ui-chevron-right"
                  tone={isActive ? 'accent' : 'current'}
                  variant="linear"
                  size={15}
                  className={`shrink-0 transition-transform ${
                    isActive ? 'translate-x-0.5 opacity-100' : 'opacity-40 group-hover:opacity-80'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* RIGHT PANE: Active Topic Panel (Clean, spacious, single topic at a time) */}
        <section
          key={activeTopic}
          className="glass-panel p-6 rounded-3xl border border-[var(--border)] shadow-md space-y-5 min-h-[430px] animate-in fade-in"
        >
          {/* ── TOPIC 1: TIMERS & BREAKS ── */}
          {activeTopic === 'timers' && (
            <>
              <div className="flex items-center space-x-3 pb-4 border-b border-[var(--border)]/70">
                <IconBadge name="alarm-clock" tone="indigo" size="sm" />
                <div>
                  <h2 className="text-base font-black text-[var(--text)]">Timers &amp; Breaks</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Choose how long your focus sessions, short breaks, and lunch breaks last
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Focus Duration */}
                <div className="p-4 rounded-2xl glass-pill border border-[var(--border)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--text)] flex items-center gap-2">
                      <FilledIcon name="target" tone="indigo" size={18} /> Focus Session
                    </span>
                    <span className="text-sm font-mono font-extrabold text-indigo-600 dark:text-indigo-400">
                      {settings.breakIntervalMins}m
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[20, 25, 45].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updateSetting('breakIntervalMins', m)}
                        className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          settings.breakIntervalMins === m
                            ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                            : 'bg-[var(--surface-card)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>

                {/* Break Duration */}
                <div className="p-4 rounded-2xl glass-pill border border-[var(--border)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--text)] flex items-center gap-2">
                      <FilledIcon name="tea-drink" tone="emerald" size={18} /> Rest Break
                    </span>
                    <span className="text-sm font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                      {settings.breakDurationMins}m
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[3, 5, 10].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updateSetting('breakDurationMins', m)}
                        className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          settings.breakDurationMins === m
                            ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                            : 'bg-[var(--surface-card)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>

                {/* Lunch Duration */}
                <div className="p-4 rounded-2xl glass-pill border border-[var(--border)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--text)] flex items-center gap-2">
                      <FilledIcon name="chopsticks-fork" tone="amber" size={18} /> Lunch Meal
                    </span>
                    <span className="text-sm font-mono font-extrabold text-amber-600 dark:text-amber-400">
                      {settings.lunchBreakMins}m
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[30, 45, 60].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updateSetting('lunchBreakMins', m)}
                        className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          settings.lunchBreakMins === m
                            ? 'bg-amber-600 text-white border-amber-500 shadow-xs'
                            : 'bg-[var(--surface-card)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 20-20-20 Eye Rest Interval */}
              <div className="p-4 rounded-2xl glass-pill border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[var(--text)]">Eye Rest Reminder (20-20-20)</div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Reminds you every {settings.eyeRestIntervalMins || 20} minutes to look away from the screen for 20 seconds
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {[15, 20, 30].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => updateSetting('eyeRestIntervalMins', mins)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        (settings.eyeRestIntervalMins || 20) === mins
                          ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)]'
                          : 'bg-[var(--surface-card)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ── TOPIC 1B: SMART EYE-REST SHIELD (20-20-20 OVERLAY + CALL AUTO-PAUSE) ── */}
          {activeTopic === 'eyeShield' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]/70">
                <div className="flex items-center space-x-3">
                  <IconBadge name="eyes" tone="cyan" size="sm" />
                  <div>
                    <h2 className="text-base font-black text-[var(--text)]">Smart Eye-Rest Shield</h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Gentle full-screen 20s eye breaks, call auto-pause, and micro posture nudges
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {onPreviewEyeShield && (
                    <button
                      type="button"
                      onClick={onPreviewEyeShield}
                      className="px-3.5 py-2 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold shadow-sm transition-all active:scale-95 cursor-pointer flex items-center gap-1.5"
                    >
                      <SolarIcon name="eyes" tone="current" variant="duotone" size={14} />
                      <span>Preview 20s Shield</span>
                    </button>
                  )}
                  {onPreviewPostureNudge && (
                    <button
                      type="button"
                      onClick={onPreviewPostureNudge}
                      className="px-3 py-2 rounded-xl border border-[var(--border)] glass-pill text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                    >
                      Test Nudge
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3.5">
                {/* Full-Screen Frosted Eye-Rest Shield Toggle */}
                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl glass-pill border border-[var(--border)]">
                  <div>
                    <div className="text-xs font-bold text-[var(--text)]">Full-Screen Eye-Rest Shield (20-20-20)</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Shows a 10s heads-up pill, then softly blurs all screens for 20s so your eyes truly rest
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.eyeRestOverlayEnabled ?? true}
                    onChange={(checked) => updateSetting('eyeRestOverlayEnabled', checked)}
                    label="Full-Screen Eye-Rest Shield"
                  />
                </div>

                {/* Eye-Rest Interval */}
                <div className="p-4 rounded-2xl glass-pill border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[var(--text)]">Eye-Rest Frequency</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Triggers every {settings.eyeRestIntervalMins || 20} minutes of active Focus time
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[15, 20, 30].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => updateSetting('eyeRestIntervalMins', mins)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          (settings.eyeRestIntervalMins || 20) === mins
                            ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)]'
                            : 'bg-[var(--surface-card)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                </div>

                {/* Smart Meeting & Call Auto-Pause */}
                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl glass-pill border border-[var(--border)]">
                  <div>
                    <div className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                      <span>Smart Call &amp; Meeting Auto-Pause</span>
                      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                        100% Local
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Checks Windows camera &amp; mic status to delay overlays during Zoom, Teams, or Meet calls (never records)
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.smartCallPauseEnabled ?? true}
                    onChange={(checked) => updateSetting('smartCallPauseEnabled', checked)}
                    label="Smart Call & Meeting Auto-Pause"
                  />
                </div>

                {/* Micro Posture & Blink Nudges */}
                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl glass-pill border border-[var(--border)]">
                  <div>
                    <div className="text-xs font-bold text-[var(--text)]">Gentle Posture &amp; Blink Nudges</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Shows a 4.5s click-through top reminder every 15 mins during Focus without stealing focus
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.postureNudgesEnabled ?? true}
                    onChange={(checked) => updateSetting('postureNudgesEnabled', checked)}
                    label="Gentle Posture & Blink Nudges"
                  />
                </div>
              </div>
            </>
          )}

          {/* ── TOPIC 2: DAILY WATER ── */}
          {activeTopic === 'water' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]/70">
                <div className="flex items-center space-x-3">
                  <IconBadge name="bottle-one" tone="cyan" size="sm" />
                  <div>
                    <h2 className="text-base font-black text-[var(--text)]">Daily Water Goal</h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Set how much water you want to drink each day and how often to remind you
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    aria-label="Daily hydration target in milliliters"
                    min="250"
                    max="10000"
                    step="50"
                    value={settings.waterTargetMl}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val) && val > 0) updateSetting('waterTargetMl', val);
                    }}
                    className="w-24 px-3 py-1.5 text-sm font-mono font-bold text-center rounded-xl bg-[var(--surface-2)] border border-[var(--border)] text-cyan-700 dark:text-cyan-400 focus:outline-hidden focus:border-cyan-500"
                  />
                  <span className="text-xs text-[var(--text-muted)] font-semibold">ml / day</span>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[var(--text)]">Quick Daily Presets</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[1500, 2000, 2500].map((ml) => (
                      <button
                        key={ml}
                        type="button"
                        onClick={() => updateSetting('waterTargetMl', ml)}
                        className={`py-3 px-4 rounded-2xl text-xs font-bold border transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                          settings.waterTargetMl === ml
                            ? 'bg-cyan-600 text-white border-cyan-500 shadow-sm'
                            : 'glass-pill text-[var(--text-muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        <span className="text-sm font-extrabold tabular-nums">{ml} ml</span>
                        <span className={settings.waterTargetMl === ml ? 'text-cyan-100 text-[11px]' : 'text-[11px] opacity-80'}>
                          {Math.round(ml / 250)} glasses
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Water Reminder Interval */}
                <div className="p-4 rounded-2xl glass-pill border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[var(--text)]">Water Reminder Interval</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Reminds you to drink water every {settings.hydrationIntervalMins || 60} minutes until you reach your goal
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[30, 45, 60, 90].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => updateSetting('hydrationIntervalMins', mins)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          (settings.hydrationIntervalMins || 60) === mins
                            ? 'bg-cyan-600 text-white border-cyan-500'
                            : 'bg-[var(--surface-card)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ── TOPIC 3: SOUNDS & ALERTS ── */}
          {activeTopic === 'sounds' && (
            <>
              <div className="flex items-center space-x-3 pb-4 border-b border-[var(--border)]/70">
                <IconBadge name="volume-notice" tone="violet" size="sm" />
                <div>
                  <h2 className="text-base font-black text-[var(--text)]">Sounds &amp; Alerts</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Choose your timer alert sound, upload custom audio, or mute sounds when busy
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {/* Sound Enabled */}
                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl glass-pill border border-[var(--border)]">
                  <div>
                    <div className="text-xs font-bold text-[var(--text)]">Play alert sounds</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Plays a sound when a timer finishes or a reminder pops up
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.soundEnabled}
                    onChange={(checked) => updateSetting('soundEnabled', checked)}
                    label="Play alert sounds"
                  />
                </div>

                {/* Auto-Mute in Meetings */}
                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl glass-pill border border-[var(--border)]">
                  <div>
                    <div className="text-xs font-bold text-[var(--text)]">Mute during meetings</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Mutes alert sounds automatically during calendar meetings and calls
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.autoMuteInMeetings || false}
                    onChange={(checked) => updateSetting('autoMuteInMeetings', checked)}
                    label="Mute during meetings"
                  />
                </div>
              </div>

              {/* Alert Sound Selector + Test + Custom Upload */}
              <div className="p-4 rounded-2xl glass-pill border border-[var(--border)] space-y-3">
                <label className="text-xs font-bold text-[var(--text)] block">Alert Sound</label>
                <div className="flex items-center gap-2.5">
                  <select
                    value={settings.selectedTone}
                    onChange={(e) => updateSetting('selectedTone', e.target.value as SoundTone)}
                    className="flex-1 rounded-xl px-3.5 py-2 text-xs font-semibold glass-panel border border-[var(--border)] text-[var(--text)] focus:outline-hidden cursor-pointer"
                  >
                    <option value="chime">Gentle Chime</option>
                    <option value="zen">Zen Singing Bowl</option>
                    <option value="bell">Soft Bell</option>
                    <option value="marimba">Warm Marimba</option>
                    <option value="splash">Gentle Splash</option>
                    <option value="digital">Crisp Digital Beep</option>
                    {settings.customSoundUrl && (
                      <option value="custom">Custom: {settings.customSoundName || 'Audio File'}</option>
                    )}
                  </select>

                  <button
                    type="button"
                    onClick={handleTestSound}
                    className="px-4 py-2 rounded-xl bg-[var(--accent)]/20 hover:bg-[var(--accent)]/30 border border-[var(--accent)]/40 text-[var(--accent)] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                    title="Test selected alert tone"
                  >
                    <Play size={13} weight="fill" />
                    <span>Test</span>
                  </button>
                </div>

                {/* Custom Audio Upload */}
                <div className="pt-1">
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac"
                    onChange={handleFileUpload}
                    className="hidden"
                  />

                  {!settings.customSoundUrl ? (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-2.5 px-3 rounded-xl border border-dashed border-[var(--border)] hover:border-[var(--accent)] bg-[var(--surface-2)]/70 hover:bg-[var(--surface-2)] text-[var(--text)] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all shadow-xs"
                    >
                      <UploadSimple size={15} weight="duotone" className="text-[var(--accent)]" />
                      <span>Upload Custom Alert Audio from PC</span>
                    </button>
                  ) : (
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--accent)]/10 border border-[var(--accent)]/30">
                      <div className="flex items-center gap-2 overflow-hidden">
                        <MusicNotes size={15} weight="duotone" className="text-[var(--accent)] shrink-0" />
                        <span className="text-xs font-bold text-[var(--text)] truncate">
                          {settings.customSoundName || 'Custom Audio'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/20 cursor-pointer"
                        >
                          Change
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveCustomAudio}
                          className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                          title="Remove custom audio"
                        >
                          <Trash size={14} weight="duotone" />
                        </button>
                      </div>
                    </div>
                  )}
                  {audioUploadError && (
                    <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 mt-1.5">
                      {audioUploadError}
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {/* ── TOPIC 4: THEME & COLORS ── */}
          {activeTopic === 'appearance' && (
            <>
              <div className="flex items-center space-x-3 pb-4 border-b border-[var(--border)]/70">
                <IconBadge name="platte" tone="pink" size="sm" />
                <div>
                  <h2 className="text-base font-black text-[var(--text)]">Theme &amp; Colors</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Choose Dark, Light, or System theme and pick your favorite 3D orb color
                  </p>
                </div>
              </div>

              {/* Theme Cards: Dark, Light, System */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <button
                  type="button"
                  onClick={() => updateSetting('theme', 'dark')}
                  className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                    settings.theme === 'dark'
                      ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40 bg-[var(--accent)]/15 shadow-sm'
                      : 'glass-pill hover:bg-[var(--surface-2)] border-[var(--border)]'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <IconBadge name="moon" tone="violet" size="xs" />
                    <div>
                      <div className="text-xs font-bold text-[var(--text)]">Dark</div>
                      <div className="text-[10px] text-[var(--text-muted)]">Easy on eyes</div>
                    </div>
                  </div>
                  {settings.theme === 'dark' && (
                    <SolarIcon name="check-one" tone="accent" variant="duotone" size={18} className="shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => updateSetting('theme', 'light')}
                  className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                    settings.theme === 'light'
                      ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40 bg-[var(--accent)]/15 shadow-sm'
                      : 'glass-pill hover:bg-[var(--surface-2)] border-[var(--border)]'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <IconBadge name="brightness" tone="amber" size="xs" />
                    <div>
                      <div className="text-xs font-bold text-[var(--text)]">Light</div>
                      <div className="text-[10px] text-[var(--text-muted)]">Soft daylight</div>
                    </div>
                  </div>
                  {settings.theme === 'light' && (
                    <SolarIcon name="check-one" tone="accent" variant="duotone" size={18} className="shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => updateSetting('theme', 'system')}
                  className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                    settings.theme === 'system'
                      ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40 bg-[var(--accent)]/15 shadow-sm'
                      : 'glass-pill hover:bg-[var(--surface-2)] border-[var(--border)]'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <IconBadge name="laptop" tone="sky" size="xs" />
                    <div>
                      <div className="text-xs font-bold text-[var(--text)]">System</div>
                      <div className="text-[10px] text-[var(--text-muted)]">Match Windows</div>
                    </div>
                  </div>
                  {settings.theme === 'system' && (
                    <SolarIcon name="check-one" tone="accent" variant="duotone" size={18} className="shrink-0" />
                  )}
                </button>
              </div>

              {/* Background Color Picker */}
              <div className="p-4 rounded-2xl glass-pill border border-[var(--border)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[var(--text)]">Background &amp; Orb Color</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Pick a color for your 3D orb, chrome, and buttons
                    </div>
                  </div>
                  {onOpenOrbMixer && (
                    <button
                      type="button"
                      onClick={onOpenOrbMixer}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border)] glass-pill text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/10 transition-colors cursor-pointer shrink-0"
                    >
                      <SolarIcon name="platte" tone="current" variant="duotone" size={15} />
                      <span>Open Full View</span>
                      <SolarIcon name="ui-arrow-up-right" tone="current" variant="linear" size={13} />
                    </button>
                  )}
                </div>
                <BackgroundColorMixer
                  hue={orbConfig.hue}
                  saturation={orbConfig.saturation}
                  glow={orbConfig.glow}
                  theme={effectiveTheme}
                  onChange={onOrbConfigChange}
                  onReset={onOrbReset}
                  className="shadow-none border-[var(--border)]/70 bg-transparent p-0"
                />
              </div>

              {/* Reduce Motion Toggle */}
              <div className="flex items-center justify-between gap-3 p-4 rounded-2xl glass-pill border border-[var(--border)]">
                <div className="flex items-center space-x-3">
                  <SolarIcon name="ui-pulse" tone="accent" variant="duotone" size={19} />
                  <div>
                    <div className="text-xs font-bold text-[var(--text)]">Reduce animations</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Switches the 3D background orb to a calm static glow to save battery
                    </div>
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.reduceMotion || false}
                  onChange={(checked) => updateSetting('reduceMotion', checked)}
                  label="Reduce animations"
                />
              </div>
            </>
          )}

          {/* ── TOPIC 5: BREAK RULES & SUPPORT ── */}
          {activeTopic === 'rules' && (
            <>
              <div className="flex items-center space-x-3 pb-4 border-b border-[var(--border)]/70">
                <IconBadge name="protect" tone="rose" size="sm" />
                <div>
                  <h2 className="text-base font-black text-[var(--text)]">Break Rules &amp; Support</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Configure break guardrails and team support links
                  </p>
                </div>
              </div>

              <div className="space-y-3.5">
                {/* Strict break mode */}
                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl glass-pill border border-[var(--border)]">
                  <div>
                    <div className="text-xs font-bold text-[var(--text)]">Strict break mode</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Asks you to confirm before skipping or stopping a break early
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.strictMode}
                    onChange={(checked) => updateSetting('strictMode', checked)}
                    label="Strict break mode"
                  />
                </div>

                {/* Support Link */}
                <div className="p-4 rounded-2xl glass-pill border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                      <FilledIcon name="love-and-help" tone="rose" size={16} />
                      <span>Company Support Link</span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {settings.eapHelplineUrl
                        ? 'Private wellness & support link shared by your team'
                        : 'No support link added by your team admin yet'}
                    </div>
                  </div>
                  {settings.eapHelplineUrl && /^https?:\/\//i.test(settings.eapHelplineUrl) && (
                    <a
                      href={settings.eapHelplineUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-1.5 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-400 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0"
                    >
                      <span>Open Link</span>
                      <ArrowSquareOut size={13} weight="bold" />
                    </a>
                  )}
                </div>
              </div>
            </>
          )}

          {/* ── TOPIC 6: ABOUT & USER GUIDE ── */}
          {activeTopic === 'about' && (
            <>
              <div className="flex items-center space-x-3 pb-4 border-b border-[var(--border)]/70">
                <IconBadge name="info" tone="sky" size="sm" />
                <div>
                  <h2 className="text-base font-black text-[var(--text)]">About PausePulse</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Version info, offline quick-start guide, and policies
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="p-4 rounded-2xl glass-pill border border-[var(--border)] flex items-center justify-between">
                  <span className="text-xs text-[var(--text-muted)] font-medium">Version</span>
                  <span className="text-xs font-bold text-[var(--text)] tabular-nums">v1.0.0</span>
                </div>
                <div className="p-4 rounded-2xl glass-pill border border-[var(--border)] flex items-center justify-between">
                  <span className="text-xs text-[var(--text-muted)] font-medium">License</span>
                  <span className="text-xs font-bold text-[var(--text)]">Commercial License</span>
                </div>
              </div>

              {/* Help & User Guide Banner */}
              <div className="p-4 rounded-2xl glass-pill border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <IconBadge name="rocket-one" tone="indigo" size="xs" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--text)]">Quick-Start User Guide &amp; FAQ</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Learn timers, 13 break tools, Pro &amp; Team activation, and shortcuts (works offline)
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setUserGuideOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5"
                >
                  <SolarIcon name="notebook-and-pen" tone="current" variant="duotone" size={14} />
                  <span>Open Guide</span>
                </button>
              </div>

              {/* Legal & Policies Links */}
              <div className="pt-3 border-t border-[var(--border)]/60 space-y-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Legal &amp; Policies
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setLegalDocOpen('terms')}
                    className="p-3 rounded-xl border border-[var(--border)] glass-pill hover:bg-[var(--surface-2)] text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <SolarIcon name="notebook-one" tone="indigo" variant="duotone" size={15} />
                    <span>Terms</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLegalDocOpen('privacy')}
                    className="p-3 rounded-xl border border-[var(--border)] glass-pill hover:bg-[var(--surface-2)] text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <SolarIcon name="protect" tone="emerald" variant="duotone" size={15} />
                    <span>Privacy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLegalDocOpen('refund')}
                    className="p-3 rounded-xl border border-[var(--border)] glass-pill hover:bg-[var(--surface-2)] text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <SolarIcon name="ui-restart" tone="amber" variant="duotone" size={15} />
                    <span>14d Refunds</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLegalDocOpen('disclaimer')}
                    className="p-3 rounded-xl border border-[var(--border)] glass-pill hover:bg-[var(--surface-2)] text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <SolarIcon name="like" tone="rose" variant="duotone" size={15} />
                    <span>Health Note</span>
                  </button>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] pt-1">
                  © {LEGAL_INFO.copyrightYear} {LEGAL_INFO.companyName}. Billing &amp; refunds handled securely by{' '}
                  {LEGAL_INFO.paymentProvider} ({LEGAL_INFO.refundWindowDays}-day refund policy).
                </p>
              </div>
            </>
          )}
        </section>
      </div>

      <LegalModal
        isOpen={legalDocOpen !== null}
        initialDoc={legalDocOpen || 'terms'}
        onClose={() => setLegalDocOpen(null)}
      />

      <UserGuideModal isOpen={userGuideOpen} onClose={() => setUserGuideOpen(false)} />
    </div>
  );
};
