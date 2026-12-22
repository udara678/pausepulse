import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  ArrowSquareOut,
  UploadSimple,
  MusicNotes,
  Trash,
} from '@phosphor-icons/react';
import { Settings, AppTheme, SoundTone } from '../types';
import { IconBadge, FilledIcon, SolarIcon } from './ui/IconBadge';
import { LegalModal } from './LegalModal';
import { UserGuideModal } from './UserGuideModal';
import { LEGAL_INFO, LegalDocId } from '../config/legal';
import { ToggleSwitch } from './common/ToggleSwitch';
import { soundEngine } from '../utils/audio';
import { BackgroundColorMixer, SUITABLE_COLOR_PRESETS, getOrbColorPreview } from './BackgroundColorMixer';

interface SettingsTabProps {
  settings: Settings;
  orbConfig: { hue: number; saturation: number; glow: number };
  onSaveSettings: (newSettings: Settings) => void;
  onOrbConfigChange: (updates: { hue?: number; saturation?: number; glow?: number }) => void;
  onOrbReset: () => void;
  onOpenOrbMixer?: () => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  orbConfig,
  onSaveSettings,
  onOrbConfigChange,
  onOrbReset,
  onOpenOrbMixer,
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

  const effectiveTheme: AppTheme = settings.theme === 'system'
    ? (isSystemDark ? 'dark' : 'light')
    : (settings.theme === 'light' ? 'light' : 'dark');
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

  // Trigger brief visual save confirmation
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

  return (
    <div className="relative z-10 max-w-3xl mx-auto space-y-5 pb-10">
      {/* ── Page Header ── */}
      <div className="flex items-center justify-between glass-panel p-4 rounded-3xl border border-[var(--border)] shadow-md">
        <div className="flex items-center space-x-3">
          <IconBadge name="setting-two" tone="slate" size="md" />
          <div>
            <h1 className="text-lg font-black tracking-tight text-[var(--text)] flex items-center gap-2">
              Settings
              {savedFeedback && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1 animate-in fade-in">
                  <SolarIcon name="check-one" tone="current" variant="duotone" size={13} /> Saved
                </span>
              )}
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Change timer lengths, water goal, sounds, and colors
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetAllDefaults}
          className="px-3 py-1.5 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors flex items-center gap-1.5 cursor-pointer"
          title="Reset all settings to default"
        >
          <SolarIcon name="ui-restart" tone="current" variant="linear" size={14} />
          <span className="hidden sm:inline">Reset Defaults</span>
        </button>
      </div>

      {/* ── SECTION 1: TIMER & BREAKS ── */}
      <div className="glass-panel p-5 rounded-3xl border border-[var(--border)] space-y-4 shadow-md">
        <div className="flex items-center space-x-2.5">
          <IconBadge name="alarm-clock" tone="indigo" size="xs" />
          <div>
            <h2 className="text-sm font-black text-[var(--text)]">Timers & Breaks</h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Choose how long your focus time, short breaks, and lunch breaks last
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {/* Focus Duration */}
          <div className="p-3.5 rounded-2xl glass-pill border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                <FilledIcon name="target" tone="indigo" size={16} /> Focus Session
              </span>
              <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
                {settings.breakIntervalMins}m
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {[20, 25, 45].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => updateSetting('breakIntervalMins', m)}
                  className={`py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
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
          <div className="p-3.5 rounded-2xl glass-pill border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                <FilledIcon name="tea-drink" tone="emerald" size={16} /> Rest Break
              </span>
              <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {settings.breakDurationMins}m
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {[3, 5, 10].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => updateSetting('breakDurationMins', m)}
                  className={`py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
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
          <div className="p-3.5 rounded-2xl glass-pill border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                <FilledIcon name="chopsticks-fork" tone="amber" size={16} /> Lunch Meal
              </span>
              <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400">
                {settings.lunchBreakMins}m
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {[30, 45, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => updateSetting('lunchBreakMins', m)}
                  className={`py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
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
        <div className="p-3 rounded-2xl glass-pill border border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[var(--text)]">Eye Rest Reminder</div>
            <div className="text-[10px] text-[var(--text-muted)]">
              Reminds you every {settings.eyeRestIntervalMins || 20} minutes to look away from the screen for 20 seconds
            </div>
          </div>
          <div className="flex items-center gap-1">
            {[15, 20, 30].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => updateSetting('eyeRestIntervalMins', mins)}
                className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  (settings.eyeRestIntervalMins || 20) === mins
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)]'
                    : 'bg-[var(--surface-card)] text-[var(--text-muted)] border-[var(--border)]'
                }`}
              >
                {mins}m
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── SECTION 2: DAILY WATER ── */}
      <div className="glass-panel p-5 rounded-3xl border border-[var(--border)] space-y-4 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2.5">
            <IconBadge name="bottle-one" tone="cyan" size="xs" />
            <div>
              <h2 className="text-sm font-black text-[var(--text)]">Daily Water Goal</h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                How much water you want to drink each day
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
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
              className="w-20 px-2 py-1 text-xs font-mono font-bold text-center rounded-xl bg-[var(--surface-2)] border border-[var(--border)] text-cyan-700 dark:text-cyan-400 focus:outline-hidden focus:border-cyan-500"
            />
            <span className="text-xs text-[var(--text-muted)] font-semibold">ml</span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          {[1500, 2000, 2500].map((ml) => (
            <button
              key={ml}
              type="button"
              onClick={() => updateSetting('waterTargetMl', ml)}
              className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                settings.waterTargetMl === ml
                  ? 'bg-cyan-600 text-white border-cyan-500 shadow-xs'
                  : 'glass-pill text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {ml} ml ({Math.round(ml / 250)} glasses)
            </button>
          ))}
        </div>

        {/* Water Reminder Interval */}
        <div className="p-3 rounded-2xl glass-pill border border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[var(--text)]">Water Reminder</div>
            <div className="text-[10px] text-[var(--text-muted)]">
              Reminds you to drink water every {settings.hydrationIntervalMins || 60} minutes until you reach your goal
            </div>
          </div>
          <div className="flex items-center gap-1">
            {[30, 45, 60, 90].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => updateSetting('hydrationIntervalMins', mins)}
                className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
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

      {/* ── SECTION 3: NOTIFICATIONS & SOUND ── */}
      <div className="glass-panel p-5 rounded-3xl border border-[var(--border)] space-y-4 shadow-md">
        <div className="flex items-center space-x-2.5">
          <IconBadge name="volume-notice" tone="violet" size="xs" />
          <div>
            <h2 className="text-sm font-black text-[var(--text)]">Sounds & Alerts</h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Choose your timer alert sound or mute sounds when busy
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-1">
          {/* Sound Enabled */}
          <div className="flex items-center justify-between p-3 rounded-2xl glass-pill border border-[var(--border)]">
            <div>
              <div className="text-xs font-bold text-[var(--text)]">Play alert sounds</div>
              <div className="text-[10px] text-[var(--text-muted)]">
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
          <div className="flex items-center justify-between p-3 rounded-2xl glass-pill border border-[var(--border)]">
            <div>
              <div className="text-xs font-bold text-[var(--text)]">Mute during meetings</div>
              <div className="text-[10px] text-[var(--text-muted)]">
                Mutes alert sounds automatically during calendar meetings and calls
              </div>
            </div>
            <ToggleSwitch
              checked={settings.autoMuteInMeetings || false}
              onChange={(checked) => updateSetting('autoMuteInMeetings', checked)}
              label="Mute during meetings"
            />
          </div>

          {/* Chime selector + Test */}
          <div className="p-3 rounded-2xl glass-pill border border-[var(--border)] space-y-2">
            <label className="text-xs font-bold text-[var(--text)] block">Alert Sound</label>
            <div className="flex items-center gap-2">
              <select
                value={settings.selectedTone}
                onChange={(e) => updateSetting('selectedTone', e.target.value as SoundTone)}
                className="flex-1 rounded-xl px-3 py-1.5 text-xs font-semibold glass-panel border border-[var(--border)] text-[var(--text)] focus:outline-hidden cursor-pointer"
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
                className="px-3 py-1.5 rounded-xl bg-[var(--accent)]/20 hover:bg-[var(--accent)]/30 border border-[var(--accent)]/40 text-[var(--accent)] text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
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
                  <span>Upload Alert Audio from Device</span>
                </button>
              ) : (
                <div className="flex items-center justify-between p-2 rounded-xl bg-[var(--accent)]/10 border border-[var(--accent)]/30">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <MusicNotes size={15} weight="duotone" className="text-[var(--accent)] shrink-0" />
                    <span className="text-[11px] font-bold text-[var(--text)] truncate">
                      {settings.customSoundName || 'Custom Audio'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-2 py-1 rounded-lg text-[10px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/20 cursor-pointer"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveCustomAudio}
                      className="p-1 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 cursor-pointer"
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
        </div>
      </div>

      {/* ── SECTION 4: THEME & COLORS ── */}
      <div className="glass-panel p-5 rounded-3xl border border-[var(--border)] space-y-4 shadow-md">
        <div className="flex items-center space-x-2.5">
          <IconBadge name="platte" tone="pink" size="xs" />
          <div>
            <h2 className="text-sm font-black text-[var(--text)]">Theme & Colors</h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Choose Dark, Light, or System theme and pick your favorite background color
            </p>
          </div>
        </div>

        {/* Theme Cards: Light, Dark, System */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {/* Dark Mode */}
          <button
            type="button"
            onClick={() => updateSetting('theme', 'dark')}
            className={`p-3 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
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
            {settings.theme === 'dark' && <SolarIcon name="check-one" tone="accent" variant="duotone" size={18} className="shrink-0" />}
          </button>

          {/* Light Mode */}
          <button
            type="button"
            onClick={() => updateSetting('theme', 'light')}
            className={`p-3 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
              settings.theme === 'light'
                ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40 bg-[var(--accent)]/15 shadow-sm'
                : 'glass-pill hover:bg-[var(--surface-2)] border-[var(--border)]'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <IconBadge name="brightness" tone="amber" size="xs" />
              <div>
                <div className="text-xs font-bold text-[var(--text)]">Light</div>
                <div className="text-[10px] text-[var(--text-muted)]">Daylight mode</div>
              </div>
            </div>
            {settings.theme === 'light' && <SolarIcon name="check-one" tone="accent" variant="duotone" size={18} className="shrink-0" />}
          </button>

          {/* System Mode */}
          <button
            type="button"
            onClick={() => updateSetting('theme', 'system')}
            className={`p-3 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
              settings.theme === 'system'
                ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40 bg-[var(--accent)]/15 shadow-sm'
                : 'glass-pill hover:bg-[var(--surface-2)] border-[var(--border)]'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <IconBadge name="laptop" tone="sky" size="xs" />
              <div>
                <div className="text-xs font-bold text-[var(--text)]">System</div>
                <div className="text-[10px] text-[var(--text-muted)]">Match OS theme</div>
              </div>
            </div>
            {settings.theme === 'system' && <SolarIcon name="check-one" tone="accent" variant="duotone" size={18} className="shrink-0" />}
          </button>
        </div>

        {/* Background Color Picker */}
        <div className="p-4 rounded-2xl glass-pill border border-[var(--border)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[var(--text)]">Background Color</div>
              <div className="text-[10px] text-[var(--text-muted)]">
                Pick a color for the background and buttons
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
        <div className="flex items-center justify-between p-3 rounded-2xl glass-pill border border-[var(--border)]">
          <div className="flex items-center space-x-2.5">
            <SolarIcon name="ui-pulse" tone="accent" variant="duotone" size={18} />
            <div>
              <div className="text-xs font-bold text-[var(--text)]">Reduce animations</div>
              <div className="text-[10px] text-[var(--text-muted)]">
                Turns off background movement to save battery
              </div>
            </div>
          </div>
          <ToggleSwitch
            checked={settings.reduceMotion || false}
            onChange={(checked) => updateSetting('reduceMotion', checked)}
            label="Reduce animations"
          />
        </div>
      </div>

      {/* ── SECTION 5: BREAK RULES & SUPPORT ── */}
      <div className="glass-panel p-5 rounded-3xl border border-[var(--border)] space-y-4 shadow-md">
        <div className="flex items-center space-x-2.5">
          <IconBadge name="protect" tone="rose" size="xs" />
          <div>
            <h2 className="text-sm font-black text-[var(--text)]">Break Rules & Support</h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Break reminders and company support link
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-1">
          {/* Strict break mode */}
          <div className="flex items-center justify-between p-3 rounded-2xl glass-pill border border-[var(--border)]">
            <div>
              <div className="text-xs font-bold text-[var(--text)]">Strict break mode</div>
              <div className="text-[10px] text-[var(--text-muted)]">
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
          <div className="p-3 rounded-2xl glass-pill border border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                <FilledIcon name="love-and-help" tone="rose" size={16} />
                Company Support Link
              </div>
              <div className="text-[10px] text-[var(--text-muted)]">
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
                className="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-400 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0"
              >
                <span>Open Link</span>
                <ArrowSquareOut size={13} weight="bold" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* ── SECTION 6: ABOUT ── */}
      <div className="glass-panel p-5 rounded-3xl border border-[var(--border)] space-y-3 shadow-md">
        <div className="flex items-center space-x-2.5">
          <IconBadge name="info" tone="sky" size="xs" />
          <div>
            <h2 className="text-sm font-black text-[var(--text)]">About PausePulse</h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Application version and license information
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-3 rounded-2xl glass-pill flex items-center justify-between">
            <span className="text-xs text-[var(--text-muted)]">Version</span>
            <span className="text-xs font-semibold text-[var(--text)] tabular-nums">v1.0.0</span>
          </div>
          <div className="p-3 rounded-2xl glass-pill flex items-center justify-between">
            <span className="text-xs text-[var(--text-muted)]">License</span>
            <span className="text-xs font-semibold text-[var(--text)]">Commercial License</span>
          </div>
        </div>

        {/* Help & User Guide Banner */}
        <div className="p-3.5 rounded-2xl glass-pill border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <IconBadge name="rocket-one" tone="indigo" size="xs" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--text)]">Quick-Start User Guide &amp; FAQ</div>
              <div className="text-[10px] text-[var(--text-muted)]">
                Learn timers, 13 break tools, Pro &amp; Team activation, and shortcuts (works offline)
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUserGuideOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5"
          >
            <SolarIcon name="notebook-and-pen" tone="current" variant="duotone" size={14} />
            <span>Open Guide</span>
          </button>
        </div>

        {/* Legal & Policies Links */}
        <div className="pt-2 border-t border-[var(--border)]/60 space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Legal & Policies
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => setLegalDocOpen('terms')}
              className="p-2.5 rounded-xl border border-[var(--border)] glass-pill hover:bg-[var(--surface-2)] text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <SolarIcon name="notebook-one" tone="indigo" variant="duotone" size={15} />
              <span>Terms</span>
            </button>
            <button
              type="button"
              onClick={() => setLegalDocOpen('privacy')}
              className="p-2.5 rounded-xl border border-[var(--border)] glass-pill hover:bg-[var(--surface-2)] text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <SolarIcon name="protect" tone="emerald" variant="duotone" size={15} />
              <span>Privacy</span>
            </button>
            <button
              type="button"
              onClick={() => setLegalDocOpen('refund')}
              className="p-2.5 rounded-xl border border-[var(--border)] glass-pill hover:bg-[var(--surface-2)] text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <SolarIcon name="ui-restart" tone="amber" variant="duotone" size={15} />
              <span>14d Refunds</span>
            </button>
            <button
              type="button"
              onClick={() => setLegalDocOpen('disclaimer')}
              className="p-2.5 rounded-xl border border-[var(--border)] glass-pill hover:bg-[var(--surface-2)] text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <SolarIcon name="like" tone="rose" variant="duotone" size={15} />
              <span>Health Note</span>
            </button>
          </div>
          <p className="text-[10px] text-[var(--text-muted)] pt-0.5">
            © {LEGAL_INFO.copyrightYear} {LEGAL_INFO.companyName}. Billing & refunds handled securely by {LEGAL_INFO.paymentProvider} ({LEGAL_INFO.refundWindowDays}-day refund policy).
          </p>
        </div>
      </div>

      <LegalModal
        isOpen={legalDocOpen !== null}
        initialDoc={legalDocOpen || 'terms'}
        onClose={() => setLegalDocOpen(null)}
      />

      <UserGuideModal
        isOpen={userGuideOpen}
        onClose={() => setUserGuideOpen(false)}
      />
    </div>
  );
};
