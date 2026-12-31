import React, { useState, useEffect, useRef } from 'react';
import { X, Minus, Square } from '@phosphor-icons/react';
import { IconBadge, FilledIcon, SolarIcon, getActivityVisual, getRewardVisual } from './components/ui/IconBadge';
import { DeskStretch } from './components/activities/DeskStretch';
import { EyeRest } from './components/activities/EyeRest';
import { Grounding54321 } from './components/activities/Grounding54321';
import { BrainDump } from './components/activities/BrainDump';
import { TaskTriage } from './components/activities/TaskTriage';
import { KudosNote } from './components/activities/KudosNote';
import { GratitudeNote } from './components/activities/GratitudeNote';
import { Energizer } from './components/activities/Energizer';
import { LongExhaleBreathe } from './components/activities/LongExhaleBreathe';
import { WalkTimer } from './components/activities/WalkTimer';
import { UserStats, Settings, TimerMode, AppTheme, UserPlan, PLAN_LIMITS, AllTimersState, ActiveNavTab, CompletedActivityLog, VerifiedEntitlement } from './types';
import { soundEngine } from './utils/audio';
import { getEntitlement, refreshEntitlement, getTeamConfig, syncTeamMetrics } from './utils/entitlementClient';
import { FocusCheckpointModal } from './components/FocusCheckpointModal';
import { HydrationCard } from './components/HydrationCard';
import { GamificationPoints } from './components/GamificationPoints';
import { PersonalMilestonesPanel } from './components/PersonalMilestonesPanel';
import { AdminDashboard } from './components/AdminDashboard';
import { LicenseGate } from './components/LicenseGate';
import { UpgradeModal } from './components/UpgradeModal';
import { DetailedAnalytics } from './components/DetailedAnalytics';
import { MoodCoach } from './components/MoodCoach';
import { BubblePopGame } from './components/BubblePopGame';
import { BackgroundColorMixer, getOrbColorPreview, getDynamicThemeTokens } from './components/BackgroundColorMixer';
import { SettingsTab } from './components/SettingsTab';
import { FuturisticSidebar } from './components/FuturisticSidebar';
import { CalendarTab } from './components/CalendarTab';
import { GlobeCollection } from '@designcodeio/threeui';
import '@designcodeio/threeui/style.css';

const TIMERS_STORAGE_KEY = 'pausepulse_independent_timers_v1';
const STATS_STORAGE_KEY = 'pausepulse_stats_v1';
const DAILY_HISTORY_KEY = 'pausepulse_daily_history_v1';

function getLocalDateStr(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function diffCalendarDays(prevStr: string, currStr: string): number {
  const [py, pm, pd] = prevStr.split('-').map(Number);
  const [cy, cm, cd] = currStr.split('-').map(Number);
  if (!py || !cy) return 0;
  const a = Date.UTC(py, pm - 1, pd);
  const b = Date.UTC(cy, cm - 1, cd);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

function applyDailyRollover(prev: UserStats, waterTargetMl: number, todayStr: string = getLocalDateStr()): UserStats {
  if (prev.lastActiveDate === todayStr) {
    return { ...prev, waterTargetMl };
  }
  const gap = prev.lastActiveDate ? diffCalendarDays(prev.lastActiveDate, todayStr) : 0;
  // Reset daily counters at midnight; preserve lifetime points; reset streak only if >1 day missed
  const nextStreak = gap > 1 ? 0 : prev.streakDays;
  return {
    ...prev,
    waterIntakeMl: 0,
    waterTargetMl,
    breaksCompleted: 0,
    activeMinutes: 0,
    streakDays: nextStreak,
    lastActiveDate: todayStr,
  };
}

function touchActivityStreak(prev: UserStats, todayStr: string = getLocalDateStr()): Partial<UserStats> {
  if (prev.lastActivityLoggedDate === todayStr) return {};
  const gap = prev.lastActivityLoggedDate ? diffCalendarDays(prev.lastActivityLoggedDate, todayStr) : 0;
  const nextStreak = gap === 1 ? prev.streakDays + 1 : Math.max(1, gap === 0 ? prev.streakDays : 1);
  return {
    streakDays: nextStreak,
    lastActivityLoggedDate: todayStr,
    lastActiveDate: todayStr,
  };
}

interface DailyHistoryEntry {
  date: string;
  focusMins: number;
  breaksCompleted: number;
  waterMl: number;
}

function updateDailyHistory(delta: Partial<Omit<DailyHistoryEntry, 'date'>>) {
  try {
    const today = getLocalDateStr();
    const raw = localStorage.getItem(DAILY_HISTORY_KEY);
    const list: DailyHistoryEntry[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex((e) => e.date === today);
    if (idx >= 0) {
      list[idx] = {
        date: today,
        focusMins: list[idx].focusMins + (delta.focusMins || 0),
        breaksCompleted: list[idx].breaksCompleted + (delta.breaksCompleted || 0),
        waterMl: list[idx].waterMl + (delta.waterMl || 0),
      };
    } else {
      list.push({
        date: today,
        focusMins: delta.focusMins || 0,
        breaksCompleted: delta.breaksCompleted || 0,
        waterMl: delta.waterMl || 0,
      });
    }
    localStorage.setItem(DAILY_HISTORY_KEY, JSON.stringify(list.slice(-14)));
  } catch {}
}

const DEFAULT_SETTINGS: Settings = {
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
};

function getInitialTimers(settings: Settings): { timers: AllTimersState; expiredModes: TimerMode[] } {
  const defaults: AllTimersState = {
    FOCUS: {
      durationSec: settings.breakIntervalMins * 60,
      endTimestamp: null,
      remainingSec: settings.breakIntervalMins * 60,
      status: 'idle',
    },
    BREAK: {
      durationSec: (settings.breakDurationMins || 3) * 60,
      endTimestamp: null,
      remainingSec: (settings.breakDurationMins || 3) * 60,
      status: 'idle',
    },
    LUNCH: {
      durationSec: (settings.lunchBreakMins || 45) * 60,
      endTimestamp: null,
      remainingSec: (settings.lunchBreakMins || 45) * 60,
      status: 'idle',
    },
  };
  const expiredModes: TimerMode[] = [];

  try {
    const saved = localStorage.getItem(TIMERS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as AllTimersState;
      const now = Date.now();
      (['FOCUS', 'BREAK', 'LUNCH'] as TimerMode[]).forEach((m) => {
        if (parsed[m]) {
          const dur = parsed[m].durationSec || defaults[m].durationSec;
          let rem = parsed[m].remainingSec;
          let stat = parsed[m].status;
          let endT = parsed[m].endTimestamp;

          if (stat === 'running' && endT) {
            const diff = Math.ceil((endT - now) / 1000);
            if (diff > 0) {
              rem = diff;
            } else {
              // Timer completed while app/tab was closed: reset cleanly and queue completion reward
              expiredModes.push(m);
              rem = dur;
              stat = 'idle';
              endT = null;
            }
          }

          defaults[m] = {
            durationSec: dur,
            endTimestamp: endT ?? null,
            remainingSec: typeof rem === 'number' && rem > 0 ? rem : dur,
            status: stat || 'idle',
          };
        }
      });
    }
  } catch (e) {
    console.error('Failed to parse saved timers:', e);
  }

  return { timers: defaults, expiredModes };
}

interface TabErrorBoundaryProps {
  children: React.ReactNode;
  onReset: () => void;
}

interface TabErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class TabErrorBoundary extends React.Component<TabErrorBoundaryProps, TabErrorBoundaryState> {
  constructor(props: TabErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): TabErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Tab render error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 max-w-md mx-auto my-12 rounded-3xl border border-rose-500/35 glass-modal text-center space-y-4 shadow-2xl">
          <div className="flex justify-center">
            <IconBadge name="caution" tone="rose" size="lg" />
          </div>
          <h3 className="text-base font-bold text-[var(--text)]">Temporary Render Error</h3>
          <p className="text-xs text-rose-700 dark:text-rose-300 font-mono">
            {this.state.error?.message || 'Component failed to mount'}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onReset();
            }}
            className="px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold shadow-lg cursor-pointer"
          >
            Return to Focus Timer
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const DEFAULT_COMPANY_REWARDS = [
  { id: 'rew_1', title: '$20 Coffee Gift Card', pointsRequired: 1000, type: 'VOUCHER' },
  { id: 'rew_2', title: 'Half-Day Paid Time Off', pointsRequired: 2500, type: 'PERK' },
  { id: 'rew_3', title: 'Desk Comfort Kit', pointsRequired: 3500, type: 'HARDWARE' },
  { id: 'rew_4', title: '$50 Health & Fitness Gift', pointsRequired: 5000, type: 'VOUCHER' },
];

interface RedeemedRewardRecord {
  id: string;
  rewardId: string;
  title: string;
  pointsSpent: number;
  code: string;
  redeemedAt: string;
}

const REDEEMED_REWARDS_KEY = 'pausepulse_redeemed_rewards_v1';

const BREAK_ACTIVITIES = [
  { id: 'desk-stretch', title: 'Desk Stretch', desc: '2-min easy stretches for your neck, shoulders, wrists, and back', component: DeskStretch },
  { id: 'eye-rest', title: '20s Eye Rest', desc: 'Look at something far away for 20 seconds to rest tired eyes', component: EyeRest },
  { id: 'grounding', title: '5-4-3-2-1 Calm Down', desc: '2.5-min calm exercise using what you can see, hear, and touch', component: Grounding54321 },
  { id: 'long-exhale', title: 'Slow Breath Out', desc: '40s slow breathing (4s in, 6s out) to let go of stress', component: LongExhaleBreathe },
  { id: 'energizer', title: 'Quick Energy Boost', desc: '1-min light body movements to wake up when feeling sleepy', component: Energizer },
  { id: 'brain-dump', title: 'Clear Your Mind', desc: '2-min private note pad to write down busy thoughts', component: BrainDump },
  { id: 'gratitude-note', title: '3 Good Things', desc: 'Write down three good things from today to lift your mood', component: GratitudeNote },
  { id: 'task-triage', title: 'Pick Top 1 Task', desc: 'List your tasks and pick the single most important one first', component: TaskTriage },
  { id: 'kudos-note', title: 'Thank Someone', desc: 'Write a quick thank-you message to a teammate or friend', component: KudosNote },
  { id: 'walk-timer', title: 'Short Walk', desc: '3-min walk timer with simple tips while you step away', component: WalkTimer },
];

export default function App() {
  const appRootRef = useRef<HTMLDivElement>(null);
  const [activeTabState, setActiveTabState] = useState<ActiveNavTab>('HOME');
  const [activeBreakActivity, setActiveBreakActivity] = useState<string | null>(null);
  const [activeBreakCategory, setActiveBreakCategory] = useState<'main' | 'body' | 'mind'>('main');

  // Redirection resolver: redirects legacy routes to new Phase 2/3 structure
  const resolveTab = (tab: ActiveNavTab): ActiveNavTab => {
    if (tab === 'ACHIEVEMENTS') return 'REWARDS';
    if (tab === 'TIMER') return 'HOME';
    return tab;
  };

  const setActiveTab = (tab: ActiveNavTab) => {
    const resolved = resolveTab(tab);
    if (resolved === 'BREAKS') {
      setActiveBreakActivity(null);
    }
    setActiveTabState(resolved);
  };

  const activeTab = activeTabState;
  const handleNavTab = setActiveTab;

  const [isSidebarExpanded, setIsSidebarExpanded] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem('pausepulse_sidebar_expanded');
      return stored !== null ? JSON.parse(stored) : false;
    } catch {
      return false;
    }
  });

  const handleToggleSidebar = () => {
    setIsSidebarExpanded((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('pausepulse_sidebar_expanded', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const [licenseStatus, setLicenseStatus] = useState<'checking' | 'unlocked' | 'gate'>('checking');

  const [companyRewards, setCompanyRewards] = useState(() => {
    try {
      const cached = localStorage.getItem('pausepulse_hr_rewards_cache');
      if (cached) return JSON.parse(cached);
    } catch {}
    return DEFAULT_COMPANY_REWARDS;
  });

  const [redeemedRewards, setRedeemedRewards] = useState<RedeemedRewardRecord[]>(() => {
    try {
      const raw = localStorage.getItem(REDEEMED_REWARDS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const handleRedeemReward = (reward: { id: string; title: string; pointsRequired: number }) => {
    if (stats.points < reward.pointsRequired) return;
    const code = `PP-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Date.now().toString().slice(-4)}`;
    const record: RedeemedRewardRecord = {
      id: `red_${Date.now()}`,
      rewardId: reward.id,
      title: reward.title,
      pointsSpent: reward.pointsRequired,
      code,
      redeemedAt: new Date().toISOString(),
    };
    setStats((prev) => ({ ...prev, points: Math.max(0, prev.points - reward.pointsRequired) }));
    setRedeemedRewards((prev) => {
      const next = [record, ...prev].slice(0, 20);
      try {
        localStorage.setItem(REDEEMED_REWARDS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    showToastMessage(`Redeemed "${reward.title}"! Code: ${code}`, 5000);
  };

  // Track claimed break activity IDs within the current focus/break epoch to prevent infinite farming
  const [claimedActivityIds, setClaimedActivityIds] = useState<string[]>([]);

  // Verified Server-Backed Entitlement State (never trusts unsigned localStorage plan strings)
  const [entitlement, setEntitlement] = useState<VerifiedEntitlement | null>(null);
  const userPlan: UserPlan = entitlement?.status === 'active' ? entitlement.plan : 'trial';

  // Upgrade Modal State
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState<boolean>(false);
  const [upgradeTargetFeature, setUpgradeTargetFeature] = useState<string | undefined>(undefined);

  // Settings (merged with DEFAULT_SETTINGS so newly added fields are never undefined)
  const [settings, setSettings] = useState<Settings>(() => {
    try {
      const saved = localStorage.getItem('pausepulse_settings');
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  // 3D Background Orb Config (Hue, Saturation, Glow)
  const [orbConfig, setOrbConfig] = useState<{ hue: number; saturation: number; glow: number }>(() => {
    try {
      const cached = localStorage.getItem('pausepulse_orb_config');
      if (cached) return JSON.parse(cached);
    } catch {}
    return {
      hue: settings.orbHue ?? 0,
      saturation: settings.orbSaturation ?? 1.0,
      glow: settings.orbGlow ?? 1.0,
    };
  });

  const handleOrbConfigChange = (updates: { hue?: number; saturation?: number; glow?: number }) => {
    setOrbConfig((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem('pausepulse_orb_config', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleOrbReset = () => {
    const def = { hue: 0, saturation: 1.0, glow: 1.0 };
    setOrbConfig(def);
    try {
      localStorage.setItem('pausepulse_orb_config', JSON.stringify(def));
    } catch {}
  };

  const [isCheckpointOpen, setIsCheckpointOpen] = useState<boolean>(false);
  const [showWelcomeBackBanner, setShowWelcomeBackBanner] = useState<boolean>(false);
  const [levelUpToast, setLevelUpToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToastMessage = (msg: string, durationMs = 3500) => {
    setLevelUpToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setLevelUpToast(null), durationMs);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync live company rewards & support link when navigating to REWARDS tab on a Team plan
  useEffect(() => {
    if (activeTab === 'REWARDS') {
      try {
        const cached = localStorage.getItem('pausepulse_hr_rewards_cache');
        if (cached) setCompanyRewards(JSON.parse(cached));
      } catch {}

      if (userPlan === 'team') {
        getTeamConfig().then((cfg) => {
          if (cfg.seatRemoved) {
            setEntitlement((prev) =>
              prev ? { ...prev, plan: 'trial', status: 'revoked', error: cfg.error } : null
            );
            showToastMessage('This PC seat was removed by your Team Admin — returned to Free Trial', 5000);
            return;
          }
          if (cfg.ok && Array.isArray(cfg.rewardsActive) && cfg.rewardsActive.length > 0) {
            setCompanyRewards(cfg.rewardsActive);
            try {
              localStorage.setItem('pausepulse_hr_rewards_cache', JSON.stringify(cfg.rewardsActive));
            } catch {}
          }
          if (cfg.ok && typeof cfg.eapHelplineUrl === 'string' && cfg.eapHelplineUrl) {
            setSettings((prev) =>
              prev.eapHelplineUrl === cfg.eapHelplineUrl
                ? prev
                : { ...prev, eapHelplineUrl: cfg.eapHelplineUrl }
            );
          }
        });
      }
    }
  }, [activeTab, userPlan]);

  // Persisted Stats with daily midnight rollover & lifetime points
  const [stats, setStats] = useState<UserStats>(() => {
    const todayStr = getLocalDateStr();
    const cachedNote = localStorage.getItem('pausepulse_checkpoint_note') || undefined;
    try {
      const saved = localStorage.getItem(STATS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as UserStats;
        return applyDailyRollover(
          {
            points: typeof parsed.points === 'number' ? parsed.points : 0,
            streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : 0,
            waterIntakeMl: typeof parsed.waterIntakeMl === 'number' ? parsed.waterIntakeMl : 0,
            waterTargetMl: settings.waterTargetMl,
            breaksCompleted: typeof parsed.breaksCompleted === 'number' ? parsed.breaksCompleted : 0,
            breaksTarget: parsed.breaksTarget || 8,
            activeMinutes: typeof parsed.activeMinutes === 'number' ? parsed.activeMinutes : 0,
            lastCheckpointNote: parsed.lastCheckpointNote || cachedNote,
            lastActiveDate: parsed.lastActiveDate || todayStr,
            lastActivityLoggedDate: parsed.lastActivityLoggedDate,
          },
          settings.waterTargetMl,
          todayStr
        );
      }
    } catch {}
    return {
      points: 2340,
      streakDays: 12,
      waterIntakeMl: 1500,
      waterTargetMl: settings.waterTargetMl,
      breaksCompleted: 5,
      breaksTarget: 8,
      activeMinutes: 185,
      lastCheckpointNote: cachedNote,
      lastActiveDate: todayStr,
      lastActivityLoggedDate: todayStr,
    };
  });

  // Persist stats to localStorage whenever they change
  useEffect(() => {
    try {
      localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
    } catch {}
  }, [stats]);

  // Independent timers state for each mode: { durationSec, endTimestamp, remainingSec, status }
  const initialTimersBundle = useRef<{ timers: AllTimersState; expiredModes: TimerMode[] } | null>(null);
  if (!initialTimersBundle.current) {
    initialTimersBundle.current = getInitialTimers(settings);
  }
  const [timers, setTimers] = useState<AllTimersState>(() => initialTimersBundle.current!.timers);
  const [displayedMode, setDisplayedMode] = useState<TimerMode>(() => {
    const running = (['FOCUS', 'BREAK', 'LUNCH'] as TimerMode[]).find(
      (m) => initialTimersBundle.current!.timers[m].status === 'running'
    );
    return running || 'FOCUS';
  });
  const [breakCompleted, setBreakCompleted] = useState<boolean>(false);
  const [breakClaimed, setBreakClaimed] = useState<boolean>(false);
  const [checkpointClaimed, setCheckpointClaimed] = useState<boolean>(false);
  const [confirmSwitch, setConfirmSwitch] = useState<{
    currentMode: TimerMode;
    newMode: TimerMode;
  } | null>(null);
  const [strictBreakWarning, setStrictBreakWarning] = useState<{
    actionLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const [eyeRestReminderVisible, setEyeRestReminderVisible] = useState<boolean>(false);
  const [hydrationReminderVisible, setHydrationReminderVisible] = useState<boolean>(false);

  // Breathing Interactive state machine (3-Phase: 4s Inhale -> 4s Hold -> 4s Exhale)
  const [breathPhase, setBreathPhase] = useState<'INHALE' | 'HOLD' | 'EXHALE'>('INHALE');
  const [breathSecs, setBreathSecs] = useState<number>(4);
  const [breathCycles, setBreathCycles] = useState<number>(0);
  const [isBreathingActive, setIsBreathingActive] = useState<boolean>(false);

  // Bubble Game states
  const [gameScore, setGameScore] = useState<number>(0);

  // One-time claim flags per break session
  const [moodActivityClaimed, setMoodActivityClaimed] = useState<boolean>(false);
  const [breathSessionClaimed, setBreathSessionClaimed] = useState<boolean>(false);
  const [gameSessionClaimed, setGameSessionClaimed] = useState<boolean>(false);
  // Increments on each completed Focus session to automatically reset all break activity claim points
  const [sessionEpoch, setSessionEpoch] = useState<number>(0);

  // Apply server-verified entitlement update (only called after Ed25519/server verification)
  const handleEntitlementUpdated = (next: VerifiedEntitlement) => {
    setEntitlement(next);
    if (next.status === 'active' && next.plan !== 'trial') {
      showToastMessage(
        `Verified ${next.plan === 'team' ? 'Team' : 'Pro'} license active`,
        3500
      );
    } else if (next.status === 'revoked') {
      showToastMessage('Subscription cancelled or revoked — returned to Free Trial', 5000);
    } else if (next.status === 'expired') {
      showToastMessage('License expired — returned to Free Trial', 5000);
    }
  };

  const openUpgradeModal = (feature?: string) => {
    setUpgradeTargetFeature(feature);
    setIsUpgradeModalOpen(true);
  };

  // Verify entitlement with Electron main process / backend server on startup + periodic re-check
  useEffect(() => {
    let active = true;

    getEntitlement().then((verified) => {
      if (!active) return;
      setEntitlement(verified);
      setLicenseStatus('unlocked');
      if (verified.status === 'revoked') {
        showToastMessage('Your license was revoked — returned to Free Trial', 5000);
      } else if (verified.status === 'expired') {
        showToastMessage('Your license has expired — returned to Free Trial', 5000);
      }
    });

    // Periodically re-verify active licenses against the server (every 6 hours)
    const recheckTimer = setInterval(() => {
      refreshEntitlement().then((verified) => {
        if (!active) return;
        setEntitlement(verified);
        if (verified.status === 'revoked' || verified.status === 'expired') {
          showToastMessage(
            verified.status === 'revoked'
              ? 'License revoked — returned to Free Trial'
              : 'License expired — returned to Free Trial',
            5000
          );
        }
      });
    }, 6 * 60 * 60 * 1000);

    return () => {
      active = false;
      clearInterval(recheckTimer);
    };
  }, []);

  // Multi-PC Team Auto-Sync: pushes anonymized daily totals & pulls live company rewards/support link
  useEffect(() => {
    if (userPlan !== 'team') return;

    let cancelled = false;
    const runSync = async () => {
      const res = await syncTeamMetrics({
        date: getLocalDateStr(),
        activeMinutes: statsRef.current.activeMinutes,
        breaksCompleted: statsRef.current.breaksCompleted,
        waterIntakeMl: statsRef.current.waterIntakeMl,
        pointsEarned: statsRef.current.points,
      });
      if (cancelled) return;

      if (res.seatRemoved) {
        setEntitlement((prev) =>
          prev ? { ...prev, plan: 'trial', status: 'revoked', error: res.error } : null
        );
        showToastMessage('This PC seat was removed by your Team Admin — returned to Free Trial', 5000);
        return;
      }

      if (res.ok) {
        if (Array.isArray(res.rewardsActive) && res.rewardsActive.length > 0) {
          setCompanyRewards(res.rewardsActive);
          try {
            localStorage.setItem('pausepulse_hr_rewards_cache', JSON.stringify(res.rewardsActive));
          } catch {}
        }
        if (typeof res.eapHelplineUrl === 'string' && res.eapHelplineUrl) {
          setSettings((prev) =>
            prev.eapHelplineUrl === res.eapHelplineUrl
              ? prev
              : { ...prev, eapHelplineUrl: res.eapHelplineUrl }
          );
        }
      }
    };

    // Debounced push when daily stats change
    const debounceId = setTimeout(runSync, 2500);
    return () => {
      cancelled = true;
      clearTimeout(debounceId);
    };
  }, [
    userPlan,
    stats.activeMinutes,
    stats.breaksCompleted,
    stats.waterIntakeMl,
    stats.points,
  ]);

  // Sync settings target
  useEffect(() => {
    setStats((prev) => ({ ...prev, waterTargetMl: settings.waterTargetMl }));
  }, [settings.waterTargetMl]);

  // System theme & reduced-motion preference detection
  const [systemIsDark, setSystemIsDark] = useState<boolean>(() => {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [osReducedMotion, setOsReducedMotion] = useState<boolean>(() => {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const themeMq = window.matchMedia('(prefers-color-scheme: dark)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleTheme = (e: MediaQueryListEvent) => setSystemIsDark(e.matches);
    const handleMotion = (e: MediaQueryListEvent) => setOsReducedMotion(e.matches);
    themeMq.addEventListener('change', handleTheme);
    motionMq.addEventListener('change', handleMotion);
    return () => {
      themeMq.removeEventListener('change', handleTheme);
      motionMq.removeEventListener('change', handleMotion);
    };
  }, []);

  // Live current time state + automatic midnight daily stats rollover
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(now);
      const todayStr = getLocalDateStr(now);
      setStats((prev) => (prev.lastActiveDate !== todayStr ? applyDailyRollover(prev, prev.waterTargetMl, todayStr) : prev));
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const getGreetingInfo = (date: Date) => {
    const hour = date.getHours();
    if (hour >= 5 && hour < 12) {
      return {
        title: 'Good morning',
        subtitle: 'Work with clear focus and take healthy short breaks.',
      };
    }
    if (hour >= 12 && hour < 17) {
      return {
        title: 'Good afternoon',
        subtitle: 'Keep going strong and remember to rest your eyes and body.',
      };
    }
    if (hour >= 17 && hour < 22) {
      return {
        title: 'Good evening',
        subtitle: 'Finish your day calmly and take gentle short breaks.',
      };
    }
    return {
      title: 'Good night',
      subtitle: 'Working late? Remember to rest your eyes often.',
    };
  };

  const currentGreeting = getGreetingInfo(currentTime);

  const effectiveTheme: 'dark' | 'light' = settings.theme === 'system'
    ? (systemIsDark ? 'dark' : 'light')
    : (settings.theme === 'light' ? 'light' : 'dark');
  const isDark = effectiveTheme === 'dark';

  // Synchronize dynamic app theme colors to match the 3D Animation Orb color & resolved theme
  useEffect(() => {
    const isDarkTheme = isDark;
    const tokens = getDynamicThemeTokens(orbConfig.hue, orbConfig.saturation, isDarkTheme);
    const root = document.documentElement;

    // Set the resolved effective theme ('dark' | 'light') on documentElement so all CSS selectors work!
    root.setAttribute('data-theme', effectiveTheme);
    root.classList.remove('theme-dark', 'theme-light', 'dark', 'light');
    root.classList.add(`theme-${effectiveTheme}`, effectiveTheme);

    const tokenEntries: [string, string][] = [
      ['--accent', tokens.accent],
      ['--accent-contrast', tokens.accentContrast],
      ['--accent-glow', tokens.accentGlow],
      ['--focus', tokens.focus],
      ['--border', tokens.border],
      ['--timer-start', tokens.timerStart],
      ['--timer-mid', tokens.timerMid],
      ['--timer-end', tokens.timerEnd],
      ['--surface', tokens.surface],
      ['--surface-2', tokens.surface2],
      ['--sky-gradient', tokens.skyGradient],
      ['--text', tokens.text],
      ['--text-muted', tokens.textMuted],
      ['--surface-card', tokens.surfaceCard],
      ['--surface-solid', tokens.surfaceSolid],
      ['--chrome-bg', tokens.chromeBg],
      ['--chrome-bg-expanded', tokens.chromeBgExpanded],
      ['--chrome-border', tokens.chromeBorder],
    ];
    if (tokens.bg) {
      tokenEntries.push(['--bg', tokens.bg]);
    }

    tokenEntries.forEach(([prop, val]) => {
      root.style.setProperty(prop, val);
      if (appRootRef.current) {
        appRootRef.current.style.setProperty(prop, val);
      }
    });
  }, [orbConfig.hue, orbConfig.saturation, effectiveTheme, isDark]);

  // Refs for stable interval ticks without tearing down setInterval every second
  const timersRef = useRef<AllTimersState>(timers);
  const settingsRef = useRef<Settings>(settings);
  const statsRef = useRef<UserStats>(stats);
  const completingModeRef = useRef<TimerMode | null>(null);
  timersRef.current = timers;
  settingsRef.current = settings;
  statsRef.current = stats;

  const notifyDesktop = (title: string, body: string) => {
    const silent = !settingsRef.current.soundEnabled;
    if (window.electronAPI?.sendNotification) {
      window.electronAPI.sendNotification(title, body, undefined, silent);
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(`PausePulse: ${title}`, { body, silent });
      } catch {}
    }
  };

  const playAlertIfEnabled = (tone?: Settings['selectedTone']) => {
    const s = settingsRef.current;
    if (!s.soundEnabled) return;
    soundEngine.playTone(tone || s.selectedTone, s.customSoundUrl);
  };

  const handleTimerCompleted = (completedMode: TimerMode, isFromReload = false) => {
    if (completingModeRef.current === completedMode) return;
    completingModeRef.current = completedMode;
    setTimeout(() => {
      if (completingModeRef.current === completedMode) {
        completingModeRef.current = null;
      }
    }, 600);

    if (!isFromReload) {
      playAlertIfEnabled();
    }

    if (completedMode === 'FOCUS') {
      const focusMins = Math.round(timersRef.current.FOCUS.durationSec / 60);
      setIsCheckpointOpen(true);
      notifyDesktop('Focus Session Complete', 'Great job! Time for a well-deserved break.');
      setStats((prev) => ({
        ...prev,
        ...touchActivityStreak(prev),
        points: prev.points + 25,
        activeMinutes: prev.activeMinutes + focusMins,
      }));
      updateDailyHistory({ focusMins });

      // Single atomic timer update: Focus & Break back to full duration & idle
      setTimers((prev) => {
        const next: AllTimersState = {
          ...prev,
          FOCUS: {
            ...prev.FOCUS,
            status: 'idle',
            endTimestamp: null,
            remainingSec: prev.FOCUS.durationSec,
          },
          BREAK: {
            ...prev.BREAK,
            status: 'idle',
            endTimestamp: null,
            remainingSec: prev.BREAK.durationSec,
          },
        };
        try {
          localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });

      // Reset per-session claim flags for this new break session
      setBreakCompleted(false);
      setBreakClaimed(false);
      setCheckpointClaimed(false);
      setBreathSessionClaimed(false);
      setBreathCycles(0);
      setBreathSecs(4);
      setBreathPhase('INHALE');
      setIsBreathingActive(false);
      setGameSessionClaimed(false);
      resetBubbleGame();
      setMoodActivityClaimed(false);
      setClaimedActivityIds([]);
      setSessionEpoch((prev) => prev + 1);
    } else if (completedMode === 'BREAK') {
      setTimers((prev) => {
        const next: AllTimersState = {
          ...prev,
          BREAK: {
            ...prev.BREAK,
            status: 'idle',
            endTimestamp: null,
            remainingSec: prev.BREAK.durationSec,
          },
        };
        try {
          localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
      setBreakCompleted(true);
      notifyDesktop('Break Finished', 'Ready to dive back into focused work?');
      setStats((prev) => ({
        ...prev,
        ...touchActivityStreak(prev),
        breaksCompleted: prev.breaksCompleted + 1,
      }));
      updateDailyHistory({ breaksCompleted: 1 });
    } else if (completedMode === 'LUNCH') {
      setTimers((prev) => {
        const next: AllTimersState = {
          ...prev,
          LUNCH: {
            ...prev.LUNCH,
            status: 'idle',
            endTimestamp: null,
            remainingSec: prev.LUNCH.durationSec,
          },
        };
        try {
          localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
      notifyDesktop('Lunch Break Finished', 'Hope you had a great meal! Welcome back.');
    }
  };

  // Process any timer that expired while the app/tab was closed
  const processedExpiredRef = useRef(false);
  useEffect(() => {
    if (processedExpiredRef.current) return;
    processedExpiredRef.current = true;
    const expired = initialTimersBundle.current?.expiredModes || [];
    if (expired.length > 0) {
      expired.forEach((m) => handleTimerCompleted(m, true));
      try {
        localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(timersRef.current));
      } catch {}
    }
  }, []);

  // Stable live timer tick + visibilitychange reconciliation (no per-second interval teardown!)
  useEffect(() => {
    const syncRunningTimer = () => {
      const currentTimers = timersRef.current;
      const runningMode = (['FOCUS', 'BREAK', 'LUNCH'] as TimerMode[]).find(
        (m) => currentTimers[m].status === 'running' && currentTimers[m].endTimestamp !== null
      );

      if (!runningMode) return;

      const now = Date.now();
      const currentTimer = currentTimers[runningMode];
      if (!currentTimer.endTimestamp) return;

      const remaining = Math.max(0, Math.ceil((currentTimer.endTimestamp - now) / 1000));

      if (remaining <= 0) {
        handleTimerCompleted(runningMode);
      } else if (remaining !== currentTimer.remainingSec) {
        setTimers((prev) => {
          if (prev[runningMode].status !== 'running') return prev;
          const next = {
            ...prev,
            [runningMode]: {
              ...prev[runningMode],
              remainingSec: remaining,
            },
          };
          try {
            localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(next));
          } catch {}
          return next;
        });
      }
    };

    const interval = setInterval(syncRunningTimer, 250);
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncRunningTimer();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // 20-20-20 Eye Rest Reminder: triggers every settings.eyeRestIntervalMins of active Focus time
  const activeFocusSecondsRef = useRef<number>(0);
  useEffect(() => {
    const intervalSecs = Math.max(5, settings.eyeRestIntervalMins || 20) * 60;
    const timer = setInterval(() => {
      if (timersRef.current.FOCUS.status === 'running') {
        activeFocusSecondsRef.current += 1;
        if (activeFocusSecondsRef.current >= intervalSecs) {
          activeFocusSecondsRef.current = 0;
          setEyeRestReminderVisible(true);
          playAlertIfEnabled('chime');
          notifyDesktop('20-20-20 Eye Rest', 'Look at something 20 feet away for 20 seconds to relax your eyes.');
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [settings.eyeRestIntervalMins]);

  // Hydration Reminder: gentle water nudge every settings.hydrationIntervalMins until daily target met
  useEffect(() => {
    const intervalMs = Math.max(15, settings.hydrationIntervalMins || 60) * 60 * 1000;
    const timer = setInterval(() => {
      const currentStats = statsRef.current;
      if (currentStats.waterIntakeMl < currentStats.waterTargetMl) {
        setHydrationReminderVisible(true);
        playAlertIfEnabled('splash');
        notifyDesktop(
          'Hydration Check',
          `You're at ${currentStats.waterIntakeMl}ml / ${currentStats.waterTargetMl}ml today. Time for a glass of water!`
        );
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [settings.hydrationIntervalMins]);

  // Electron System Idle Detection: gently auto-pause running Focus timer after 5m OS inactivity
  const wasSystemIdleRef = useRef<boolean>(false);
  useEffect(() => {
    const unsubscribe = window.electronAPI?.onIdleStateChange?.(({ isIdle }) => {
      if (isIdle && !wasSystemIdleRef.current) {
        wasSystemIdleRef.current = true;
        if (timersRef.current.FOCUS.status === 'running') {
          pauseModeDirectly('FOCUS');
          showToastMessage('Auto-paused Focus timer after 5m system inactivity', 5000);
        }
      } else if (!isIdle && wasSystemIdleRef.current) {
        wasSystemIdleRef.current = false;
      }
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const announceModeStart = (modeToStart: TimerMode) => {
    playAlertIfEnabled();
    if (modeToStart === 'FOCUS') {
      notifyDesktop('Focus Session Started', 'Deep work mode active. Stay focused!');
      if (stats.lastCheckpointNote) setShowWelcomeBackBanner(true);
    } else if (modeToStart === 'BREAK') {
      notifyDesktop('Break Time Started', `Take a ${Math.round(timersRef.current.BREAK.durationSec / 60)}-minute break now!`);
      setBreakCompleted(false);
    } else if (modeToStart === 'LUNCH') {
      notifyDesktop('Lunch Break Started', `Enjoy your ${Math.round(timersRef.current.LUNCH.durationSec / 60)}-minute meal break!`);
    }
  };

  const startModeDirectly = (modeToStart: TimerMode) => {
    const now = Date.now();
    setTimers((prev) => {
      const target = prev[modeToStart];
      const remaining = target.remainingSec > 0 ? target.remainingSec : target.durationSec;
      const endTimestamp = now + remaining * 1000;

      const next: AllTimersState = {
        ...prev,
        [modeToStart]: {
          ...target,
          status: 'running',
          remainingSec: remaining,
          endTimestamp,
        },
      };
      try {
        localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });

    announceModeStart(modeToStart);
  };

  const handleStartTimer = (modeToStart: TimerMode) => {
    // If another mode is currently running, check Strict Break Mode or prompt switch dialog
    const currentlyRunning = (['FOCUS', 'BREAK', 'LUNCH'] as TimerMode[]).find(
      (m) => m !== modeToStart && timers[m].status === 'running'
    );

    if (currentlyRunning) {
      if (currentlyRunning === 'BREAK' && settings.strictMode && timers.BREAK.remainingSec > 0) {
        setStrictBreakWarning({
          actionLabel: `Switch to ${modeToStart === 'FOCUS' ? 'Focus' : 'Lunch'}`,
          onConfirm: () => {
            setStrictBreakWarning(null);
            setConfirmSwitch({ currentMode: currentlyRunning, newMode: modeToStart });
          },
        });
        return;
      }
      setConfirmSwitch({
        currentMode: currentlyRunning,
        newMode: modeToStart,
      });
      return;
    }

    startModeDirectly(modeToStart);
  };

  const handleConfirmSwitch = () => {
    if (!confirmSwitch) return;
    const { currentMode, newMode } = confirmSwitch;
    const now = Date.now();

    setTimers((prev) => {
      // 1. Pause current
      const curr = prev[currentMode];
      const currRemaining = curr.endTimestamp
        ? Math.max(0, Math.ceil((curr.endTimestamp - now) / 1000))
        : curr.remainingSec;

      // 2. Start new
      const target = prev[newMode];
      const newRemaining = target.remainingSec > 0 ? target.remainingSec : target.durationSec;
      const newEnd = now + newRemaining * 1000;

      const next: AllTimersState = {
        ...prev,
        [currentMode]: {
          ...curr,
          status: 'paused',
          endTimestamp: null,
          remainingSec: currRemaining,
        },
        [newMode]: {
          ...target,
          status: 'running',
          remainingSec: newRemaining,
          endTimestamp: newEnd,
        },
      };
      try {
        localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });

    announceModeStart(newMode);
    setConfirmSwitch(null);
  };

  useEffect(() => {
    if (!confirmSwitch && !strictBreakWarning) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (strictBreakWarning) setStrictBreakWarning(null);
        else if (confirmSwitch) setConfirmSwitch(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmSwitch, strictBreakWarning]);

  const handleCancelSwitch = () => {
    setConfirmSwitch(null);
  };

  const pauseModeDirectly = (modeToPause: TimerMode) => {
    const now = Date.now();
    setTimers((prev) => {
      const current = prev[modeToPause];
      const remaining = current.endTimestamp
        ? Math.max(0, Math.ceil((current.endTimestamp - now) / 1000))
        : current.remainingSec;

      const next: AllTimersState = {
        ...prev,
        [modeToPause]: {
          ...current,
          status: 'paused',
          endTimestamp: null,
          remainingSec: remaining,
        },
      };
      try {
        localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handlePauseTimer = (modeToPause: TimerMode) => {
    if (
      modeToPause === 'BREAK' &&
      settings.strictMode &&
      timers.BREAK.status === 'running' &&
      timers.BREAK.remainingSec > 0
    ) {
      setStrictBreakWarning({
        actionLabel: 'Pause Break Early',
        onConfirm: () => {
          setStrictBreakWarning(null);
          pauseModeDirectly('BREAK');
        },
      });
      return;
    }
    pauseModeDirectly(modeToPause);
  };

  const resetModeDirectly = (modeToReset: TimerMode) => {
    setTimers((prev) => {
      const current = prev[modeToReset];
      const next: AllTimersState = {
        ...prev,
        [modeToReset]: {
          ...current,
          status: 'idle',
          endTimestamp: null,
          remainingSec: current.durationSec,
        },
      };
      try {
        localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    if (modeToReset === 'BREAK') {
      setBreakCompleted(false);
    }
  };

  const handleResetTimer = (modeToReset: TimerMode) => {
    if (
      modeToReset === 'BREAK' &&
      settings.strictMode &&
      timers.BREAK.status === 'running' &&
      timers.BREAK.remainingSec > 0
    ) {
      setStrictBreakWarning({
        actionLabel: 'Skip & Reset Break',
        onConfirm: () => {
          setStrictBreakWarning(null);
          resetModeDirectly('BREAK');
        },
      });
      return;
    }
    resetModeDirectly(modeToReset);
  };

  // Auto-pause breathing when navigating away from BREATHING tab
  useEffect(() => {
    if (activeTab !== 'BREATHING' && isBreathingActive) {
      setIsBreathingActive(false);
    }
  }, [activeTab, isBreathingActive]);

  // 3-Phase Breathing Engine (StrictMode-safe: no nested setStates inside updater)
  const breathStateRef = useRef({ phase: breathPhase, secs: breathSecs });
  breathStateRef.current = { phase: breathPhase, secs: breathSecs };

  useEffect(() => {
    if (!isBreathingActive || activeTab !== 'BREATHING') return;

    const timer = setInterval(() => {
      const { phase, secs } = breathStateRef.current;
      if (secs > 1) {
        setBreathSecs(secs - 1);
      } else if (phase === 'INHALE') {
        setBreathPhase('HOLD');
        setBreathSecs(4);
        playAlertIfEnabled('chime');
      } else if (phase === 'HOLD') {
        setBreathPhase('EXHALE');
        setBreathSecs(4);
        playAlertIfEnabled('chime');
      } else {
        setBreathPhase('INHALE');
        setBreathSecs(4);
        setBreathCycles((c) => c + 1);
        playAlertIfEnabled('zen');
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isBreathingActive, activeTab]);

  const resetBubbleGame = () => {
    setGameScore(0);
  };

  const handleSaveCheckpoint = (note: string) => {
    const bonusPts = checkpointClaimed ? 0 : 10;
    if (!checkpointClaimed) setCheckpointClaimed(true);
    setStats((prev) => ({
      ...prev,
      ...touchActivityStreak(prev),
      points: prev.points + bonusPts,
      lastCheckpointNote: note,
      lastCheckpointTime: new Date().toISOString(),
    }));
    try {
      localStorage.setItem('pausepulse_checkpoint_note', note);
    } catch {}
    setIsCheckpointOpen(false);
    setDisplayedMode('BREAK');

    // Actually start the break timer (matching "Save & Start Break" button!)
    const now = Date.now();
    setTimers((prev) => {
      const focusCurr = prev.FOCUS;
      const focusRem = focusCurr.endTimestamp
        ? Math.max(0, Math.ceil((focusCurr.endTimestamp - now) / 1000))
        : focusCurr.remainingSec;
      const breakTarget = prev.BREAK;
      const breakRem = breakTarget.remainingSec > 0 ? breakTarget.remainingSec : breakTarget.durationSec;
      const next: AllTimersState = {
        ...prev,
        FOCUS: focusCurr.status === 'running'
          ? { ...focusCurr, status: 'paused', endTimestamp: null, remainingSec: focusRem }
          : focusCurr,
        BREAK: {
          ...breakTarget,
          status: 'running',
          remainingSec: breakRem,
          endTimestamp: now + breakRem * 1000,
        },
      };
      try {
        localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    setBreakCompleted(false);
    if (bonusPts > 0) {
      showToastMessage('Checkpoint saved (+10 pts) — Break started');
    } else {
      showToastMessage('Checkpoint saved — Break started');
    }
  };

  const handleAddWater = (amountMl: number) => {
    const clampedMl = Math.max(10, Math.min(2000, Math.round(amountMl)));
    playAlertIfEnabled('splash');
    // Cap daily hydration bonus points at daily target + 500ml to prevent infinite point farming
    const bonusPts = stats.waterIntakeMl < stats.waterTargetMl + 500 && clampedMl >= 100 ? 20 : 0;
    setStats((prev) => ({
      ...prev,
      ...touchActivityStreak(prev),
      waterIntakeMl: prev.waterIntakeMl + clampedMl,
      points: prev.points + bonusPts,
    }));
    updateDailyHistory({ waterMl: clampedMl });
    notifyDesktop(
      'Hydration Logged',
      bonusPts > 0
        ? `Awesome! Logged ${clampedMl}ml of water (+${bonusPts} points)`
        : `Logged ${clampedMl}ml of water — daily hydration points goal reached!`
    );
  };

  const handleSaveSettings = (newSettings: Settings) => {
    setSettings(newSettings);
    try {
      localStorage.setItem('pausepulse_settings', JSON.stringify(newSettings));
    } catch {}

    setTimers((prev) => {
      const newFocusDur = newSettings.breakIntervalMins * 60;
      const newBreakDur = (newSettings.breakDurationMins || 3) * 60;
      const newLunchDur = (newSettings.lunchBreakMins || 45) * 60;

      const next: AllTimersState = {
        FOCUS: {
          ...prev.FOCUS,
          durationSec: newFocusDur,
          remainingSec: prev.FOCUS.status === 'idle' ? newFocusDur : prev.FOCUS.remainingSec,
        },
        BREAK: {
          ...prev.BREAK,
          durationSec: newBreakDur,
          remainingSec: prev.BREAK.status === 'idle' ? newBreakDur : prev.BREAK.remainingSec,
        },
        LUNCH: {
          ...prev.LUNCH,
          durationSec: newLunchDur,
          remainingSec: prev.LUNCH.status === 'idle' ? newLunchDur : prev.LUNCH.remainingSec,
        },
      };
      try {
        localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleToggleTheme = () => {
    const nextTheme: AppTheme = isDark ? 'light' : 'dark';
    const updated = { ...settings, theme: nextTheme };
    setSettings(updated);
    try {
      localStorage.setItem('pausepulse_settings', JSON.stringify(updated));
    } catch {}
  };

  const handleToggleSilentMode = () => {
    const nextSoundEnabled = !settings.soundEnabled;
    const updated = { ...settings, soundEnabled: nextSoundEnabled };
    setSettings(updated);
    try {
      localStorage.setItem('pausepulse_settings', JSON.stringify(updated));
    } catch {}
  };

  const handleClaimBonus = (
    bonusPts: number,
    activityTitle: string,
    claimType?: 'mood' | 'breath' | 'game',
    activityKey?: string
  ) => {
    if (activityKey && claimedActivityIds.includes(activityKey)) {
      showToastMessage(`Already claimed "${activityTitle}" this session — complete a Focus sprint to reset.`);
      return;
    }
    if (activityKey) {
      setClaimedActivityIds((prev) => [...prev, activityKey]);
    }
    setStats((prev) => ({
      ...prev,
      ...touchActivityStreak(prev),
      points: prev.points + bonusPts,
    }));
    showToastMessage(`Claimed +${bonusPts} pts for ${activityTitle}!`);
    if (claimType === 'mood') setMoodActivityClaimed(true);
    if (claimType === 'breath') {
      setBreathSessionClaimed(true);
      handleLogActivity({
        moodId: 'neutral',
        activityId: '3-phase-breathing',
        activityTitle: 'Calm Breathing',
        timestamp: Date.now(),
      });
    }
    if (claimType === 'game') {
      setGameSessionClaimed(true);
      handleLogActivity({
        moodId: 'neutral',
        activityId: 'bubble-pop',
        activityTitle: 'Bubble Pop Game',
        timestamp: Date.now(),
      });
    }
  };

  const handleLogActivity = (log: Omit<CompletedActivityLog, 'id'>) => {
    try {
      const existing = localStorage.getItem('pausepulse_activity_history');
      const list: CompletedActivityLog[] = existing ? JSON.parse(existing) : [];
      const newEntry: CompletedActivityLog = {
        id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        ...log,
      };
      list.unshift(newEntry);
      // Keep last 100 entries
      localStorage.setItem('pausepulse_activity_history', JSON.stringify(list.slice(0, 100)));
    } catch (e) {
      console.error('Failed to save activity log:', e);
    }
  };

  // Helper formatting
  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Level info based on tier gating (true intra-tier progress percentage)
  // Unified Level Scale: 0-499 (L1) / 500-1499 (L2) / 1500-2999 (L3) / 3000+ (L4)
  const getLevelInfo = (pts: number) => {
    if (pts < 500) {
      return { name: 'Starter', level: 1, next: 500, percent: Math.round((pts / 500) * 100) };
    }
    if (pts < 1500) {
      return { name: 'Regular', level: 2, next: 1500, percent: Math.round(((pts - 500) / 1000) * 100) };
    }
    if (!PLAN_LIMITS[userPlan].allTiers) {
      return { name: 'Regular (Trial Max)', level: 2, next: 1500, percent: 100 };
    }
    if (pts < 3000) {
      return { name: 'Pro Master', level: 3, next: 3000, percent: Math.round(((pts - 1500) / 1500) * 100) };
    }
    return { name: 'Champion', level: 4, next: 3000, percent: 100 };
  };

  const levelInfo = getLevelInfo(stats.points);

  const runningMode = (['FOCUS', 'BREAK', 'LUNCH'] as TimerMode[]).find(
    (m) => timers[m].status === 'running'
  );
  const isAnyRunning = !!runningMode;
  const activeTopMode = runningMode || displayedMode;
  const activeTopTimer = timers[activeTopMode];

  const currentDisplayTimer = timers[displayedMode];
  const currentDuration = currentDisplayTimer.durationSec;
  const currentRemaining = currentDisplayTimer.remainingSec;

  // SVG circular timer circumference calculations
  const circleRadius = 70;
  const circumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset = circumference - (circumference * currentRemaining) / Math.max(currentDuration, 1);

  const isReducedMotion = settings.reduceMotion || osReducedMotion;

  // ── Phase 4: Per-page orb behavior ──────────────────────────
  const orbPageStyle = React.useMemo(() => {
    // Full: HOME, BREAKS, BREATHING, GAMES, MOOD, HYDRATION, BACKGROUND_COLOR
    // Subtle: ANALYTICS (Insights), REWARDS, SETTINGS
    // Dim: HR_PORTAL
    const fullPages: ActiveNavTab[] = ['HOME', 'TIMER', 'BREAKS', 'BREATHING', 'GAMES', 'MOOD', 'HYDRATION', 'BACKGROUND_COLOR'];
    const subtlePages: ActiveNavTab[] = ['ANALYTICS', 'REWARDS', 'SETTINGS', 'CALENDAR'];
    
    if (fullPages.includes(activeTab)) {
      return {
        opacity: isDark ? 0.95 : 0.98,
        blur: false,
        filter: isDark ? 'brightness(1)' : 'saturate(1.12) contrast(1.04)',
      };
    }
    if (subtlePages.includes(activeTab)) {
      return {
        opacity: isDark ? 0.3 : 0.28,
        blur: true,
        filter: isDark ? 'brightness(0.8) blur(12px)' : 'saturate(1.15) blur(12px)',
      };
    }
    // HR_PORTAL - static and dim
    return {
      opacity: isDark ? 0.12 : 0.12,
      blur: true,
      filter: isDark ? 'brightness(0.5) blur(16px)' : 'saturate(1.0) blur(16px)',
    };
  }, [activeTab, isDark]);

  // Keep the 3D background orb animation completely steady when clicking buttons or switching timers
  const orbAnimProps = React.useMemo(() => {
    const activeSpeed = isReducedMotion ? 0 : 1.0;

    return {
      speed: activeSpeed,
      scale: 1.0,
      smokeSpeed: activeSpeed,
      hue: orbConfig.hue,
      saturation: orbConfig.saturation * (isDark ? 1.0 : 1.12),
      glow: orbConfig.glow,
      starSpeed: activeSpeed,
      brightness: 1.0,
      lightMode: !isDark,
    };
  }, [orbConfig, isDark, isReducedMotion]);


  // Memoize the background orb element so 1-second timer ticks never re-render the WebGL canvas
  const memoizedOrbElement = React.useMemo(() => {
    if (isReducedMotion) {
      return (
        <div className="w-full h-full flex items-center justify-center">
          <div
            className="w-[460px] h-[460px] max-w-[80vw] max-h-[80vh] rounded-full"
            style={{
              background: `radial-gradient(circle at 42% 38%, ${getOrbColorPreview(orbAnimProps.hue, orbAnimProps.saturation)}, transparent 72%)`,
              opacity: isDark ? 0.42 : 0.55,
            }}
          />
        </div>
      );
    }
    return (
      <GlobeCollection
        variant="energy-orb"
        speed={orbAnimProps.speed}
        scale={orbAnimProps.scale}
        smokeScale={1.00}
        smokeStrength={1.00}
        smokeSpeed={orbAnimProps.smokeSpeed}
        hue={orbAnimProps.hue}
        saturation={orbAnimProps.saturation}
        glow={orbAnimProps.glow}
        starDensity={1.00}
        starSpeed={orbAnimProps.starSpeed}
        starSize={1.00}
        brightness={orbAnimProps.brightness}
        opacity={1.00}
        lightMode={orbAnimProps.lightMode}
      />
    );
  }, [isReducedMotion, orbAnimProps, isDark]);

  // License gate
  if (licenseStatus === 'gate') {
    return (
      <LicenseGate
        theme={effectiveTheme}
        onActivated={(verified) => {
          setEntitlement(verified);
          setLicenseStatus('unlocked');
        }}
        onTrial={() => {
          setLicenseStatus('unlocked');
        }}
      />
    );
  }

  return (
    <div
      ref={appRootRef}
      data-theme={effectiveTheme}
      data-reduce-motion={isReducedMotion ? 'true' : 'false'}
      style={{
        backgroundColor: 'var(--bg)',
        backgroundImage: 'var(--sky-gradient)',
        backgroundAttachment: 'fixed',
      }}
      className="relative w-full h-screen flex flex-col font-['Inter',sans-serif] overflow-hidden select-none bg-[var(--bg)] text-[var(--text)] transition-colors duration-300"
    >
      {/* ═══════════════════════════════════════════════
           GLOBAL ENERGY ORB (mounted once, unmounted for true GPU/battery saving when reduceMotion is on)
         ═══════════════════════════════════════════════ */}
      <div
        className={`fixed top-14 bottom-0 left-16 right-0 pointer-events-none z-0 overflow-hidden transition-[opacity,filter] duration-[600ms] ease-in-out ${
          orbPageStyle.blur ? 'orb-blurred' : ''
        }`}
        style={{
          opacity: orbPageStyle.opacity,
          filter: orbPageStyle.filter,
        }}
        aria-hidden="true"
      >
        <div className="shader-frame absolute inset-0 overflow-hidden">
          {memoizedOrbElement}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════
           TOP TITLE BAR (Mac Traffic Lights + Mode Info Pill + Controls)
         ═══════════════════════════════════════════════ */}
      <header className="titlebar-drag relative z-20 h-14 flex-shrink-0 flex items-center justify-between px-4 border-b border-[var(--chrome-border)] glass-chrome transition-colors">
        {/* Left: Application Logo (High-visibility, large, glowing) */}
        <button
          type="button"
          className="flex items-center space-x-3 titlebar-nodrag cursor-pointer select-none group py-0.5 px-2 rounded-xl transition-all duration-200 hover:bg-[var(--surface-2)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          onClick={() => setActiveTab('TIMER')}
          title="PausePulse - Click to return to Focus Timer"
          aria-label="PausePulse Home"
        >
          <img
            src={isDark ? './logo.png' : './logo-light-mode.png'}
            alt="PausePulse"
            className="h-9 w-auto object-contain transition-all duration-200 group-hover:scale-105 drop-shadow-[0_0_12px_rgba(99,102,241,0.35)]"
          />
        </button>

        {/* Center: Live Running Timer Pill */}
        <div className="hidden sm:flex items-center">
          <div className="px-4 py-1 rounded-full text-xs font-medium flex items-center space-x-2 border glass-pill">
            <div className={`w-2 h-2 rounded-full ${isAnyRunning ? 'bg-[var(--success)] animate-pulse' : 'bg-[var(--warning)]'}`} />
            <span className="text-[var(--text)] tabular-nums">
              {activeTopMode === 'FOCUS' ? 'Focus' : activeTopMode === 'LUNCH' ? 'Lunch Break' : 'Short Break'} —{' '}
              {formatTime(activeTopTimer.remainingSec)}
            </span>
            {isAnyRunning && (
              <span className="text-[10px] text-[var(--accent)] font-semibold uppercase tracking-wider ml-1">
                (Running)
              </span>
            )}
          </div>
        </div>

        {/* Right: Plan Badge Pill + Action Controls + Electron Window Controls */}
        <div className="flex items-center space-x-2 titlebar-nodrag">
          {/* Plan Badge Pill */}
          <button
            type="button"
            onClick={() => openUpgradeModal()}
            className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              userPlan === 'team'
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-500/25'
                : userPlan === 'pro'
                ? 'bg-[var(--accent)]/15 border-[var(--border)] text-[var(--accent)] hover:bg-[var(--accent)]/25'
                : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25'
            }`}
            title="Click to view plan features or switch plans"
          >
            {userPlan === 'team' ? (
              <SolarIcon name="crown-three" tone="current" variant="duotone" size={15} />
            ) : userPlan === 'pro' ? (
              <SolarIcon name="crown-three" tone="current" variant="duotone" size={15} />
            ) : (
              <SolarIcon name="star" tone="current" variant="duotone" size={14} />
            )}
            <span className="uppercase text-[10px] tracking-wider">
              {userPlan === 'team' ? 'Team Plan' : userPlan === 'pro' ? 'Pro Monthly' : 'Free Trial'}
            </span>
            <SolarIcon name="ui-arrow-up-right" tone="current" variant="linear" size={13} className="opacity-70" />
          </button>

          {/* Light / Dark Mode Toggle Button */}
          <button
            type="button"
            onClick={handleToggleTheme}
            className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            <SolarIcon
              name={isDark ? 'brightness' : 'moon'}
              tone="current"
              variant="linear"
              size={16}
            />
          </button>

          {/* Silent Mode Toggle Button (Sound On / Silent Mode On) */}
          <button
            type="button"
            onClick={handleToggleSilentMode}
            className={`p-1.5 rounded-lg border transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
              !settings.soundEnabled
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500/25'
                : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'
            }`}
            title={settings.soundEnabled ? 'Sound is Enabled — Click for Silent Mode' : 'Silent Mode is Active (Muted) — Click to enable sound'}
            aria-label={settings.soundEnabled ? 'Mute audio' : 'Unmute audio'}
          >
            <SolarIcon
              name={settings.soundEnabled ? 'ui-volume-on' : 'ui-volume-off'}
              tone="current"
              variant={settings.soundEnabled ? 'linear' : 'duotone'}
              size={16}
            />
          </button>

          {/* Desktop Frameless Window Controls (Electron only) */}
          {typeof window !== 'undefined' && window.electronAPI && (
            <div className="flex items-center space-x-1 pl-2 ml-1 border-l border-[var(--border)]">
              <button
                type="button"
                onClick={() => window.electronAPI?.minimizeWindow()}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                title="Minimize window"
                aria-label="Minimize window"
              >
                <Minus size={14} weight="bold" />
              </button>
              <button
                type="button"
                onClick={() => window.electronAPI?.toggleMaximizeWindow?.()}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                title="Maximize or restore window"
                aria-label="Maximize or restore window"
              >
                <Square size={12} weight="bold" />
              </button>
              <button
                type="button"
                onClick={() => window.electronAPI?.closeWindow()}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-rose-500 transition-colors cursor-pointer"
                title="Hide to system tray"
                aria-label="Close window to tray"
              >
                <X size={14} weight="bold" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* ═══════════════════════════════════════════════
           MAIN BODY: Left Sidebar + Right Content View
         ═══════════════════════════════════════════════ */}
      <div className="relative z-10 flex-1 flex overflow-hidden">
        {/* ── LEFT SIDEBAR (Futuristic Cyber Dock) ────── */}
        <FuturisticSidebar
          activeTab={activeTab}
          setActiveTab={handleNavTab}
          isAnyRunning={isAnyRunning}
          waterIntakeMl={stats.waterIntakeMl}
          userPlan={userPlan}
          points={stats.points}
          levelInfo={levelInfo}
          levelUpToast={levelUpToast}
          isDark={isDark}
          isExpanded={isSidebarExpanded}
          onToggleExpanded={handleToggleSidebar}
          onToggleTheme={handleToggleTheme}
          isHRAdmin={PLAN_LIMITS[userPlan].hrDashboard}
        />

        {/* ── RIGHT MAIN VIEW ─────────────────────────── */}
        <main className="relative flex-1 min-h-0 flex flex-col overflow-y-auto p-6 transition-colors bg-transparent">
          {/* Floating Live Wellness Reminders (20-20-20 Eye Rest & Hydration) */}
          {(eyeRestReminderVisible || hydrationReminderVisible) && (
            <div className="fixed bottom-5 right-5 z-40 flex flex-col gap-2.5 max-w-sm w-[calc(100%-2.5rem)] pointer-events-auto">
              {eyeRestReminderVisible && (
                <div className="glass-modal p-3.5 rounded-2xl border border-indigo-500/40 shadow-2xl flex items-start gap-3 animate-in slide-in-from-top">
                  <IconBadge name="eyes" tone="sky" size="md" />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div>
                      <div className="text-xs font-extrabold text-[var(--text)]">20-20-20 Eye Rest Time</div>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Look at something 20 feet away for 20 seconds to reduce eye strain.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEyeRestReminderVisible(false);
                          setActiveTabState('BREAKS');
                          setActiveBreakActivity('eye-rest');
                        }}
                        className="px-3 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] text-[11px] font-bold hover:opacity-90 cursor-pointer"
                      >
                        Start 20s Eye Rest
                      </button>
                      <button
                        type="button"
                        onClick={() => setEyeRestReminderVisible(false)}
                        className="px-2.5 py-1 rounded-lg border border-[var(--border)] text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {hydrationReminderVisible && (
                <div className="glass-modal p-3.5 rounded-2xl border border-cyan-500/40 shadow-2xl flex items-start gap-3 animate-in slide-in-from-top">
                  <IconBadge name="bottle-one" tone="cyan" size="md" />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div>
                      <div className="text-xs font-extrabold text-[var(--text)]">Hydration Reminder</div>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        You&apos;re at {stats.waterIntakeMl}ml / {stats.waterTargetMl}ml today. Take a quick sip!
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          handleAddWater(250);
                          setHydrationReminderVisible(false);
                        }}
                        className="px-3 py-1 rounded-lg bg-cyan-600 text-white text-[11px] font-bold hover:bg-cyan-500 cursor-pointer"
                      >
                        +1 Glass (250ml)
                      </button>
                      <button
                        type="button"
                        onClick={() => setHydrationReminderVisible(false)}
                        className="px-2.5 py-1 rounded-lg border border-[var(--border)] text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                      >
                        Later
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}


          <TabErrorBoundary key={activeTab} onReset={() => setActiveTab('TIMER')}>
            {/* TAB 1: HOME (Option B: Top Dynamic Island Controls + Dead-Center Orb Countdown Ring + Wide Bottom Dock) */}
            {(activeTab === 'HOME' || activeTab === 'TIMER') && (
              <>
                {/* 2. Dead-Center Countdown Ring: Shares exact viewport bounds with the 3D Energy Orb (fixed top-14 bottom-0 left-16 right-0) so it is ALWAYS mathematically centered inside the sphere */}
                <div className="fixed top-14 bottom-0 left-16 right-0 pointer-events-none z-10 flex items-center justify-center">
                  <div className="relative inline-flex items-center justify-center">
                    <svg width="224" height="224" viewBox="0 0 160 160" className="transform -rotate-90">
                      {/* Background track */}
                      <circle
                        cx="80"
                        cy="80"
                        r={circleRadius}
                        fill="none"
                        stroke={!isDark && !isReducedMotion ? 'rgba(255, 255, 255, 0.34)' : 'var(--track-bg)'}
                        strokeWidth="7"
                      />
                      {/* Draining progress ring */}
                      <circle
                        cx="80"
                        cy="80"
                        r={circleRadius}
                        fill="none"
                        stroke={!isDark && !isReducedMotion ? '#ffffff' : 'var(--accent)'}
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        style={!isDark && !isReducedMotion ? { filter: 'drop-shadow(0 0 8px rgba(15, 23, 42, 0.35))' } : undefined}
                        className="transition-all duration-1000 ease-linear"
                      />
                    </svg>

                    {/* Timer numbers directly centered inside orb — zero shift on button clicks */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center select-none">
                      <div
                        className={`text-5xl font-black tabular-nums tracking-tight ${
                          !isDark && !isReducedMotion
                            ? 'text-white [text-shadow:0_2px_16px_rgba(9,8,18,0.68),0_1px_3px_rgba(9,8,18,0.48)]'
                            : 'text-[var(--text)] drop-shadow-md'
                        }`}
                      >
                        {formatTime(currentRemaining)}
                      </div>
                      <div
                        className={`text-xs font-semibold mt-1.5 flex items-center gap-1.5 ${
                          !isDark && !isReducedMotion
                            ? 'text-white/95 [text-shadow:0_1px_10px_rgba(9,8,18,0.72)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${timers[displayedMode].status === 'running' ? 'bg-[var(--success)] animate-pulse' : 'bg-[var(--warning)]'}`} />
                        <span>
                          {timers[displayedMode].status === 'idle'
                            ? displayedMode === 'FOCUS'
                              ? 'Ready to focus'
                              : displayedMode === 'BREAK'
                              ? breakCompleted
                                ? 'Break complete!'
                                : 'Ready for a break'
                              : 'Ready for lunch'
                            : timers[displayedMode].status === 'paused'
                            ? 'Paused'
                            : displayedMode === 'FOCUS'
                            ? `Next break in ${Math.max(1, Math.ceil(currentRemaining / 60))} min`
                            : `Focus resumes in ${Math.max(1, Math.ceil(currentRemaining / 60))} min`}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="relative z-20 w-full max-w-[1440px] min-h-full mx-auto -mt-2 -mb-3 flex flex-col justify-between pointer-events-none">
                  {/* 1. Top Row: Greeting (Left) | Dynamic Island Controls (Dead-Center Above Orb) | Mode Selector (Right) */}
                  <div className="w-full space-y-2.5 pt-1 pointer-events-auto">
                    <div className="w-full grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-center gap-3">
                      {/* Left: Greeting near sidebar */}
                      <div className={`justify-self-start transition-[padding] duration-200 ease-in-out ${isSidebarExpanded ? 'pl-[164px]' : 'pl-0'}`}>
                        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[var(--text)]">
                          {currentGreeting.title}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                          {currentGreeting.subtitle}
                        </p>
                      </div>

                      {/* Center: Dynamic Island Action Controls (Start/Pause + Reset + Contextual Actions) */}
                      <div className="justify-self-center inline-flex items-center gap-2 flex-wrap justify-center p-1.5 rounded-2xl glass-2 border border-[var(--border)] shadow-md">
                        {/* Start / Resume */}
                        {timers[displayedMode].status !== 'running' && (
                          <button
                            type="button"
                            onClick={() => handleStartTimer(displayedMode)}
                            className="px-5 py-2 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold shadow-md shadow-purple-500/20 transition-all active:scale-95 flex items-center gap-2 cursor-pointer whitespace-nowrap"
                          >
                            <SolarIcon name="ui-play" tone="current" variant="duotone" size={15} />
                            <span>
                              {timers[displayedMode].status === 'paused'
                                ? 'Resume'
                                : `Start ${displayedMode === 'FOCUS' ? 'focus' : displayedMode === 'BREAK' ? 'break' : 'lunch'}`}
                            </span>
                          </button>
                        )}

                        {/* Pause */}
                        {timers[displayedMode].status === 'running' && (
                          <button
                            type="button"
                            onClick={() => handlePauseTimer(displayedMode)}
                            className="px-5 py-2 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold shadow-md shadow-purple-500/20 transition-all active:scale-95 flex items-center gap-2 cursor-pointer whitespace-nowrap"
                          >
                            <SolarIcon name="ui-pause" tone="current" variant="duotone" size={15} />
                            <span>Pause</span>
                          </button>
                        )}

                        {/* Reset */}
                        <button
                          type="button"
                          onClick={() => handleResetTimer(displayedMode)}
                          className="px-4 py-2 rounded-xl text-xs font-bold glass-pill text-[var(--text)] hover:bg-[var(--surface-2)] transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <SolarIcon name="ui-restart" tone="current" variant="linear" size={15} />
                          <span>Reset</span>
                        </button>

                        {/* Break Claim (breaksCompleted already incremented on timer finish — no double-count!) */}
                        {displayedMode === 'BREAK' && (
                          <button
                            type="button"
                            disabled={!breakCompleted || breakClaimed}
                            onClick={() => {
                              if (!breakCompleted || breakClaimed) return;
                              setBreakClaimed(true);
                              setStats((prev) => ({ ...prev, ...touchActivityStreak(prev), points: prev.points + 50 }));
                              showToastMessage('Claimed +50 pts for completing break!');
                            }}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                              breakClaimed
                                ? 'glass-pill text-[var(--success)] border border-[var(--success)]/40 cursor-not-allowed'
                                : breakCompleted
                                ? 'bg-[var(--success)] hover:opacity-90 text-white cursor-pointer animate-pulse'
                                : 'glass-pill text-[var(--text-muted)] cursor-not-allowed opacity-60'
                            }`}
                          >
                            <SolarIcon name="check-one" tone="current" variant="duotone" size={15} />
                            <span>{breakClaimed ? 'Claimed' : breakCompleted ? 'Claim (+50 pts)' : 'Complete break'}</span>
                          </button>
                        )}

                        {/* Save Note (Focus Only) */}
                        {displayedMode === 'FOCUS' && timers.FOCUS.status === 'running' && (
                          <button
                            type="button"
                            onClick={() => setIsCheckpointOpen(true)}
                            className="px-4 py-2 rounded-xl text-xs font-bold glass-pill text-[var(--accent)] hover:bg-[var(--surface-2)] transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <SolarIcon name="bookmark-one" tone="current" variant="duotone" size={15} />
                            <span>Save Note</span>
                          </button>
                        )}
                      </div>

                      {/* Right: Mode Selector Tabs with Icons (Wide horizontal pill aligned right) */}
                      <div className="justify-self-start lg:justify-self-end p-1.5 rounded-2xl glass-pill flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setDisplayedMode('FOCUS')}
                          className={`flex items-center justify-center gap-2 px-4 sm:px-5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            displayedMode === 'FOCUS'
                              ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-sm'
                              : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]/60'
                          }`}
                        >
                          <SolarIcon
                            name="target"
                            tone="current"
                            variant={displayedMode === 'FOCUS' ? 'duotone' : 'linear'}
                            size={16}
                          />
                          <span>Focus</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDisplayedMode('BREAK')}
                          className={`flex items-center justify-center gap-2 px-4 sm:px-5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            displayedMode === 'BREAK'
                              ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-sm'
                              : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]/60'
                          }`}
                        >
                          <SolarIcon
                            name="tea-drink"
                            tone="current"
                            variant={displayedMode === 'BREAK' ? 'duotone' : 'linear'}
                            size={16}
                          />
                          <span>Break</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDisplayedMode('LUNCH')}
                          className={`flex items-center justify-center gap-2 px-4 sm:px-5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            displayedMode === 'LUNCH'
                              ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-sm'
                              : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]/60'
                          }`}
                        >
                          <SolarIcon
                            name="chopsticks-fork"
                            tone="current"
                            variant={displayedMode === 'LUNCH' ? 'duotone' : 'linear'}
                            size={16}
                          />
                          <span>Lunch</span>
                        </button>
                      </div>
                    </div>

                    {/* Welcome Back Saved Note (subtle centered strip below header row, never shifts orb or countdown ring) */}
                    {showWelcomeBackBanner && stats.lastCheckpointNote && (
                      <div className="w-full max-w-[540px] mx-auto p-2.5 rounded-2xl glass-2 border border-[var(--border)] flex items-center justify-between shadow-sm">
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <SolarIcon name="bookmark-one" tone="accent" variant="duotone" size={16} className="shrink-0" />
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider">
                              Last Saved Note:
                            </span>
                            <p className="text-xs font-semibold text-[var(--text)] truncate">"{stats.lastCheckpointNote}"</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowWelcomeBackBanner(false)}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0"
                        >
                          <X size={14} weight="bold" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 3. Wide Horizontal Bottom Stats Dock: Sits cleanly below the 3D orb */}
                  <div className={`w-full grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 pb-1 mt-auto pointer-events-auto transition-[padding] duration-200 ease-in-out ${isSidebarExpanded ? 'pl-[164px]' : 'pl-0'}`}>
                    {/* Focus Time */}
                    <div className="glass-2 px-4 py-2.5 rounded-2xl border border-[var(--border)] flex items-center justify-between gap-3 shadow-sm">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FilledIcon name="stopwatch" tone="indigo" size={20} className="shrink-0" />
                        <span className="text-xs text-[var(--text-muted)] font-medium truncate">Focus time</span>
                      </div>
                      <span className="text-lg font-extrabold tabular-nums text-[var(--text)] shrink-0">
                        {stats.activeMinutes}m
                      </span>
                    </div>

                    {/* Breaks */}
                    <div className="glass-2 px-4 py-2.5 rounded-2xl border border-[var(--border)] flex items-center justify-between gap-3 shadow-sm">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FilledIcon name="hourglass-full" tone="emerald" size={20} className="shrink-0" />
                        <span className="text-xs text-[var(--text-muted)] font-medium truncate">Breaks done</span>
                      </div>
                      <span className="text-lg font-extrabold tabular-nums text-[var(--text)] shrink-0">
                        {stats.breaksCompleted}
                      </span>
                    </div>

                    {/* Water with +1 glass button */}
                    <div className="glass-2 px-4 py-2.5 rounded-2xl border border-[var(--border)] flex items-center justify-between gap-2 shadow-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <FilledIcon name="water-level" tone="cyan" size={19} className="shrink-0" />
                        <div className="flex flex-col leading-tight min-w-0">
                          <span className="text-sm font-extrabold tabular-nums text-[var(--text)] truncate">
                            {Math.floor(stats.waterIntakeMl / 250)}/{Math.round(stats.waterTargetMl / 250)}{' '}
                            <span className="text-[11px] font-medium text-[var(--text-muted)]">glasses</span>
                          </span>
                          <span className="text-[10px] tabular-nums text-[var(--text-muted)]">
                            {stats.waterIntakeMl}ml
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddWater(250)}
                        className="px-2.5 py-1.5 rounded-xl bg-[var(--accent)]/15 text-[var(--accent)] hover:bg-[var(--accent)]/25 text-[11px] font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        +1 glass
                      </button>
                    </div>

                    {/* Streak */}
                    <div className="glass-2 px-4 py-2.5 rounded-2xl border border-[var(--border)] flex items-center justify-between gap-3 shadow-sm">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FilledIcon name="fire" tone="amber" size={20} className="shrink-0" />
                        <span className="text-xs text-[var(--text-muted)] font-medium truncate">Day streak</span>
                      </div>
                      <span className="text-lg font-extrabold tabular-nums text-amber-600 dark:text-amber-400 shrink-0">
                        {stats.streakDays}d
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}

          {/* TAB 2: HYDRATION */}
          {activeTab === 'HYDRATION' && (
            <div className="relative z-10 max-w-xl mx-auto space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab('HOME')}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border)] glass-pill text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                >
                  <SolarIcon name="ui-arrow-left" tone="current" variant="linear" size={14} />
                  <span>Back to Home</span>
                </button>
                <span className="text-xs font-bold text-[var(--accent)] font-mono">+20 pts per log</span>
              </div>
              <HydrationCard
                currentMl={stats.waterIntakeMl}
                targetMl={stats.waterTargetMl}
                theme={effectiveTheme}
                onAddWater={handleAddWater}
              />
            </div>
          )}

          {/* TAB: BREAKS HUB */}
          {activeTab === 'BREAKS' && (
            <div className="relative z-10 w-full max-w-[1440px] mx-auto space-y-4">
              {activeBreakActivity ? (
                (() => {
                  const currentAct = BREAK_ACTIVITIES.find((a) => a.id === activeBreakActivity);
                  if (!currentAct) return null;
                  const Component = currentAct.component;
                  return (
                    <div className="space-y-4 max-w-2xl mx-auto">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setActiveBreakActivity(null)}
                          className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border)] glass-pill text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                        >
                          <SolarIcon name="ui-arrow-left" tone="current" variant="linear" size={14} />
                          <span>Back to Breaks Hub</span>
                        </button>
                        <span className="text-xs font-bold text-[var(--accent)] font-mono flex items-center gap-1">
                          {claimedActivityIds.includes(currentAct.id) ? (
                            <>
                              <SolarIcon name="check-one" tone="current" variant="duotone" size={14} />
                              <span>Claimed this session</span>
                            </>
                          ) : (
                            '+30 pts reward'
                          )}
                        </span>
                      </div>
                      <div className="glass-panel p-6 rounded-3xl border border-[var(--border)]">
                        <Component
                          onComplete={(id: string) => {
                            handleClaimBonus(30, currentAct.title, 'mood', currentAct.id);
                            handleLogActivity({
                              moodId: 'neutral',
                              activityId: id || currentAct.id,
                              activityTitle: currentAct.title,
                              timestamp: Date.now(),
                            });
                          }}
                          theme={effectiveTheme}
                        />
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="space-y-5">
                  {/* Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-[var(--border)]/40">
                    <div className="flex items-center gap-3">
                      <IconBadge name="tea-drink" tone="amber" size="md" />
                      <div>
                        <h2 className="text-lg sm:text-xl font-black tracking-tight text-[var(--text)]">
                          Breaks &amp; Rest Activities
                        </h2>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                          Choose a category on the left to open quick eye, body, or mind resets.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-mono font-bold px-3 py-1 rounded-xl glass-2 border border-[var(--border)] text-[var(--accent)]">
                        3 categories · 13 activities
                      </span>
                    </div>
                  </div>

                  {/* Clean Flanking Layout: Left 3 Category Tabs | Center Unobstructed 3D Orb | Right Active Category Activities */}
                  <div className="flex flex-col md:flex-row items-stretch md:items-start justify-between gap-5 lg:gap-8">
                    {/* LEFT WING: 3 Clean Click-to-Expand Category Tabs */}
                    <div className="w-full md:w-[270px] lg:w-[305px] xl:w-[320px] 2xl:w-[360px] shrink-0 space-y-2.5">
                      <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Categories
                      </div>

                      {[
                        {
                          id: 'main' as const,
                          title: 'Main Break Tools',
                          subtitle: 'Mood Check-in, Breathing & Bubble Pop',
                          count: '3 tools',
                          icon: 'ui-sparkles' as const,
                          tone: 'pink' as const,
                        },
                        {
                          id: 'body' as const,
                          title: 'Body & Eye Rest',
                          subtitle: 'Eye Rest, Stretch, Energy Boost & Walk',
                          count: '4 activities',
                          icon: 'helpcenter' as const,
                          tone: 'emerald' as const,
                        },
                        {
                          id: 'mind' as const,
                          title: 'Calm Your Mind',
                          subtitle: 'Grounding, Slow Exhale, Notes & Tasks',
                          count: '6 activities',
                          icon: 'brain' as const,
                          tone: 'indigo' as const,
                        },
                      ].map((cat) => {
                        const isActive = activeBreakCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setActiveBreakCategory(cat.id)}
                            aria-expanded={isActive}
                            className={`relative w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 group ${
                              isActive
                                ? 'glass-panel bg-[var(--accent)]/15 border-[var(--accent)]/45 shadow-md'
                                : 'glass-2 border-[var(--border)] hover:border-[var(--accent)]/35 hover:bg-[var(--surface-2)]/50'
                            }`}
                          >
                            {isActive && (
                              <span
                                aria-hidden="true"
                                className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-8 rounded-r-full bg-[var(--accent)]"
                              />
                            )}
                            <div className="flex items-center gap-3 min-w-0">
                              <IconBadge name={cat.icon} tone={cat.tone} size="sm" className="shrink-0 group-hover:scale-105" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <h3
                                    className={`text-xs font-extrabold truncate ${
                                      isActive ? 'text-[var(--accent)]' : 'text-[var(--text)]'
                                    }`}
                                  >
                                    {cat.title}
                                  </h3>
                                </div>
                                <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                                  {cat.subtitle}
                                </p>
                                <span className="inline-block mt-1 text-[10px] font-mono font-semibold text-[var(--text-muted)] opacity-85">
                                  {cat.count}
                                </span>
                              </div>
                            </div>
                            <SolarIcon
                              name="ui-chevron-right"
                              tone={isActive ? 'accent' : 'current'}
                              variant="linear"
                              size={16}
                              className={`shrink-0 transition-transform ${
                                isActive ? 'translate-x-0.5 opacity-100' : 'opacity-40 group-hover:opacity-85'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>

                    {/* CENTER: Pure unobstructed space displaying 3D Energy Orb animation */}
                    <div className="hidden md:block flex-1 min-w-[200px] min-h-[380px] sm:min-h-[440px] pointer-events-none" />

                    {/* RIGHT WING: Expanded Activities for the Selected Category ONLY */}
                    <div
                      key={activeBreakCategory}
                      className="w-full md:w-[285px] lg:w-[305px] xl:w-[325px] 2xl:w-[380px] shrink-0 space-y-2.5 animate-in fade-in"
                    >
                      {activeBreakCategory === 'main' && (
                        <>
                          <div className="flex items-center justify-between px-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                              <SolarIcon name="ui-sparkles" tone="accent" variant="duotone" size={14} />
                              <span>Main Break Tools</span>
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)] font-mono">3 tools</span>
                          </div>

                          <div className="space-y-2.5">
                            <button
                              type="button"
                              onClick={() => setActiveTab('MOOD')}
                              className="w-full text-left p-3.5 rounded-2xl glass-2 border border-[var(--border)] hover:border-pink-500/60 hover:bg-pink-500/5 transition-all cursor-pointer flex items-start gap-3 group"
                            >
                              <IconBadge name="face-with-smiling-open-eyes" tone="pink" size="md" className="group-hover:scale-105" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1">
                                  <h3 className="text-xs font-bold text-[var(--text)]">Mood Check-in</h3>
                                  <span className="text-[9px] font-bold font-mono px-1.5 py-0.5 rounded-md bg-pink-500/15 text-pink-700 dark:text-pink-400 shrink-0">
                                    +30 pts
                                  </span>
                                </div>
                                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                                  Pick how you feel right now to get a helpful break activity.
                                </p>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => setActiveTab('BREATHING')}
                              className="w-full text-left p-3.5 rounded-2xl glass-2 border border-[var(--border)] hover:border-cyan-500/60 hover:bg-cyan-500/5 transition-all cursor-pointer flex items-start gap-3 group"
                            >
                              <IconBadge name="whirlwind" tone="cyan" size="md" className="group-hover:scale-105" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1">
                                  <h3 className="text-xs font-bold text-[var(--text)]">Calm Breathing</h3>
                                  <span className="text-[9px] font-bold font-mono px-1.5 py-0.5 rounded-md bg-cyan-500/15 text-cyan-700 dark:text-cyan-400 shrink-0">
                                    +30 pts
                                  </span>
                                </div>
                                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                                  Breathe in 4s, hold 4s, breathe out 4s to relax fast.
                                </p>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => setActiveTab('GAMES')}
                              className="w-full text-left p-3.5 rounded-2xl glass-2 border border-[var(--border)] hover:border-amber-500/60 hover:bg-amber-500/5 transition-all cursor-pointer flex items-start gap-3 group"
                            >
                              <IconBadge name="soap-bubble" tone="violet" size="md" className="group-hover:scale-105" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1">
                                  <h3 className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                                    <span>Bubble Pop Game</span>
                                    {!PLAN_LIMITS[userPlan].bubbleGame && (
                                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-400">
                                        PRO
                                      </span>
                                    )}
                                  </h3>
                                  <span className="text-[9px] font-bold font-mono px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400 shrink-0">
                                    +30 pts
                                  </span>
                                </div>
                                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                                  Pop colorful bubbles to relax and earn +30 bonus points.
                                </p>
                              </div>
                            </button>
                          </div>
                        </>
                      )}

                      {activeBreakCategory === 'body' && (
                        <>
                          <div className="flex items-center justify-between px-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                              <SolarIcon name="helpcenter" tone="accent" variant="duotone" size={14} />
                              <span>Body &amp; Eye Rest</span>
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)] font-mono">4 activities</span>
                          </div>

                          <div className="space-y-2.5">
                            {BREAK_ACTIVITIES.filter((a) =>
                              ['desk-stretch', 'eye-rest', 'energizer', 'walk-timer'].includes(a.id)
                            ).map((act) => {
                              const visual = getActivityVisual(act.id);
                              return (
                                <button
                                  key={act.id}
                                  type="button"
                                  onClick={() => setActiveBreakActivity(act.id)}
                                  className="w-full text-left p-3.5 rounded-2xl glass-2 border border-[var(--border)] hover:border-[var(--accent)]/60 hover:bg-[var(--surface-2)]/40 transition-all cursor-pointer flex items-start gap-3 group"
                                >
                                  <IconBadge name={visual.name} tone={visual.tone} size="md" className="group-hover:scale-105" />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-1">
                                      <h4 className="text-xs font-bold text-[var(--text)] truncate">{act.title}</h4>
                                      <span className="text-[9px] font-bold font-mono px-1.5 py-0.5 rounded-md bg-[var(--accent)]/15 text-[var(--accent)] shrink-0">
                                        {claimedActivityIds.includes(act.id) ? 'Done' : '+30 pts'}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug line-clamp-2">
                                      {act.desc}
                                    </p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}

                      {activeBreakCategory === 'mind' && (
                        <>
                          <div className="flex items-center justify-between px-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                              <SolarIcon name="brain" tone="accent" variant="duotone" size={14} />
                              <span>Calm Your Mind</span>
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)] font-mono">6 activities</span>
                          </div>

                          <div className="space-y-2">
                            {BREAK_ACTIVITIES.filter((a) =>
                              ['grounding', 'long-exhale', 'brain-dump', 'gratitude-note', 'task-triage', 'kudos-note'].includes(a.id)
                            ).map((act) => {
                              const visual = getActivityVisual(act.id);
                              return (
                                <button
                                  key={act.id}
                                  type="button"
                                  onClick={() => setActiveBreakActivity(act.id)}
                                  className="w-full text-left p-3 rounded-2xl glass-2 border border-[var(--border)] hover:border-[var(--accent)]/60 hover:bg-[var(--surface-2)]/40 transition-all cursor-pointer flex items-start gap-3 group"
                                >
                                  <IconBadge name={visual.name} tone={visual.tone} size="md" className="group-hover:scale-105" />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-1">
                                      <h4 className="text-xs font-bold text-[var(--text)] truncate">{act.title}</h4>
                                      <span className="text-[9px] font-bold font-mono px-1.5 py-0.5 rounded-md bg-[var(--accent)]/15 text-[var(--accent)] shrink-0">
                                        {claimedActivityIds.includes(act.id) ? 'Done' : '+30 pts'}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug line-clamp-2">
                                      {act.desc}
                                    </p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: UPGRADED MOOD COACH */}
          {activeTab === 'MOOD' && (
            <div className="relative z-10 w-full max-w-4xl mx-auto space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab('BREAKS')}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border)] glass-pill text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                >
                  <SolarIcon name="ui-arrow-left" tone="current" variant="linear" size={14} />
                  <span>Back to Breaks Hub</span>
                </button>
                <span className="text-xs font-bold text-[var(--accent)] font-mono">+30 pts per activity</span>
              </div>
              <MoodCoach
                key={sessionEpoch}
                theme={effectiveTheme}
                userPlan={userPlan}
                soundEnabled={settings.soundEnabled}
                onClaimPoints={(pts, label) => handleClaimBonus(pts, label, 'mood', `mood_${label}`)}
                onLogActivity={handleLogActivity}
                onNavigateTo={(tab, action) => {
                  setActiveTab(tab as any);
                  if (tab === 'TIMER' && action === 'start_focus') {
                    setDisplayedMode('FOCUS');
                    handleStartTimer('FOCUS');
                  }
                }}
                onAddWater={handleAddWater}
                eapHelplineUrl={settings.eapHelplineUrl}
                onOpenUpgrade={openUpgradeModal}
              />
            </div>
          )}

          {/* TAB 4: BREATHING EXERCISE (3-Phase: Inhale -> Hold -> Exhale) */}
          {activeTab === 'BREATHING' && (
            <div className="relative z-10 max-w-md mx-auto space-y-4 py-2">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab('BREAKS')}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border)] glass-pill text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                >
                  <SolarIcon name="ui-arrow-left" tone="current" variant="linear" size={14} />
                  <span>Back to Breaks Hub</span>
                </button>
                <span className="text-xs font-bold text-[var(--accent)] font-mono">+30 pts reward</span>
              </div>
              <div className="text-center space-y-6 glass-panel p-6 rounded-3xl">
                <div className="flex flex-col items-center gap-1.5">
                  <IconBadge name="whirlwind" tone="cyan" size="md" />
                  <h2 className="text-lg font-black tracking-tight text-[var(--text)]">Calm Breathing</h2>
                  <p className="text-xs text-[var(--text-muted)]">Breathe in 4s · Hold 4s · Breathe out 4s</p>
                </div>

                {/* 3 Step Indicator Pills */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'INHALE', label: '1. Breathe In (4s)', color: 'border-cyan-500 text-cyan-700 dark:text-cyan-400 bg-cyan-500/15' },
                    { id: 'HOLD', label: '2. Hold (4s)', color: 'border-indigo-500 text-indigo-700 dark:text-indigo-400 bg-indigo-500/15' },
                    { id: 'EXHALE', label: '3. Breathe Out (4s)', color: 'border-emerald-500 text-emerald-700 dark:text-emerald-400 bg-emerald-500/15' },
                  ].map((s) => (
                    <div
                      key={s.id}
                      className={`py-2 px-1 rounded-xl border text-[11px] sm:text-xs font-bold transition-all ${
                        isBreathingActive && breathPhase === s.id
                          ? `${s.color} shadow-lg scale-105 font-black`
                          : 'border-[var(--border)] text-[var(--text-muted)] glass-pill'
                      }`}
                    >
                      {s.label}
                    </div>
                  ))}
                </div>

                {/* Animated Breathing Circle */}
                <div className="relative w-40 h-40 mx-auto my-5 flex items-center justify-center">
                  <div
                    className={`absolute inset-0 rounded-full border-4 transition-all ease-in-out ${
                      !isBreathingActive
                        ? 'scale-100 bg-cyan-500/15 border-cyan-500/60 duration-300'
                        : breathPhase === 'INHALE'
                        ? 'scale-115 bg-cyan-500/20 border-cyan-500 dark:border-cyan-400 shadow-2xl shadow-cyan-500/40 duration-[4000ms]'
                        : breathPhase === 'HOLD'
                        ? 'scale-115 bg-indigo-500/25 border-indigo-500 dark:border-indigo-400 shadow-2xl shadow-indigo-500/40 duration-[1000ms]'
                        : 'scale-75 bg-emerald-500/20 border-emerald-500 dark:border-emerald-400 shadow-lg shadow-emerald-500/30 duration-[4000ms]'
                    }`}
                  />
                  <div className="text-center z-10">
                    <span className="text-5xl font-black font-mono text-[var(--text)]">{breathSecs}</span>
                    <div className="text-[10px] text-[var(--text-muted)] font-bold uppercase mt-1">
                      Cycle #{breathCycles + 1}
                    </div>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsBreathingActive(!isBreathingActive)}
                    className="px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold shadow-lg transition-all cursor-pointer flex items-center space-x-1.5"
                  >
                    <SolarIcon name={isBreathingActive ? 'ui-pause' : 'ui-play'} tone="current" variant="duotone" size={15} />
                    <span>{isBreathingActive ? 'Pause Breathing' : 'Start Guided Breathing'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsBreathingActive(false);
                      setBreathPhase('INHALE');
                      setBreathSecs(4);
                      setBreathCycles(0);
                    }}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold border border-[var(--border)] glass-pill text-[var(--text)] hover:bg-[var(--surface-2)] transition-all cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <SolarIcon name="ui-restart" tone="current" variant="linear" size={14} />
                    <span>Reset</span>
                  </button>

                  <button
                    type="button"
                    disabled={breathCycles < 1 || breathSessionClaimed}
                    onClick={() => handleClaimBonus(30, '3-Phase Breathing', 'breath')}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 ${
                      breathSessionClaimed
                        ? 'glass-pill text-[var(--success)] border border-[var(--success)]/40 cursor-not-allowed'
                        : breathCycles >= 1
                        ? 'bg-[var(--success)] hover:opacity-90 text-white shadow-md shadow-emerald-500/30 cursor-pointer animate-pulse'
                        : 'glass-pill text-[var(--text-muted)] cursor-not-allowed opacity-60'
                    }`}
                  >
                    {breathSessionClaimed ? (
                      <SolarIcon name="check-one" tone="current" variant="duotone" size={14} />
                    ) : (
                      <SolarIcon name="ui-sparkles" tone="current" variant="duotone" size={14} />
                    )}
                    <span>{breathSessionClaimed ? 'Claimed' : 'Claim +30 Pts'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: STRESS BUSTER MINI GAME (With Pro Plan Gating) */}
          {activeTab === 'GAMES' && (
            <div className="relative z-10 max-w-md mx-auto space-y-4 py-2 text-center">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab('BREAKS')}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border)] glass-pill text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                >
                  <SolarIcon name="ui-arrow-left" tone="current" variant="linear" size={14} />
                  <span>Back to Breaks Hub</span>
                </button>
                <span className="text-xs font-bold text-[var(--accent)] font-mono">+30 pts reward</span>
              </div>
              {!PLAN_LIMITS[userPlan].bubbleGame ? (
                <div className="p-8 rounded-3xl border border-[var(--border)] glass-panel text-center space-y-4">
                  <div className="flex justify-center">
                    <IconBadge name="soap-bubble" tone="violet" size="xl" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-[var(--text)]">Bubble Pop Game is a Pro Feature</h3>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      Pop bubbles to relax during breaks and earn +30 bonus points.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openUpgradeModal('Bubble Pop Game')}
                    className="px-6 py-2.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold shadow-md shadow-purple-500/25 cursor-pointer active:scale-95 transition-all"
                  >
                    Unlock Game with Pro ($4.99)
                  </button>
                </div>
              ) : (
                <BubblePopGame
                  theme={effectiveTheme}
                  soundEnabled={settings.soundEnabled}
                  gameSessionClaimed={gameSessionClaimed}
                  gameScore={gameScore}
                  onScoreChange={(delta) => setGameScore(s => s + delta)}
                  onClaimPoints={() => handleClaimBonus(30, 'Stress Buster Game', 'game')}
                  onResetGame={resetBubbleGame}
                />
              )}
            </div>
          )}

          {/* TAB 6: PERSONAL ANALYTICS (7-Day charts and peak hours) */}
          {activeTab === 'ANALYTICS' && (
            <div className="relative z-10 space-y-4">
              <DetailedAnalytics
                theme={effectiveTheme}
                userPlan={userPlan}
                onUpgradeClick={() => openUpgradeModal('7-Day Personal Analytics')}
                stats={stats}
              />
            </div>
          )}

          {/* TAB 7: MILESTONES (Personal/Trial) & COMPANY REWARDS (Team Plan Only) */}
          {(activeTab === 'REWARDS' || activeTab === 'ACHIEVEMENTS') && (
            <div className="relative z-10 max-w-2xl mx-auto space-y-5">
              {/* Top: Gamification Tiers & Lifetime Health Level */}
              <GamificationPoints
                points={stats.points}
                breaksCompleted={stats.breaksCompleted}
                activeMinutes={stats.activeMinutes}
                theme={effectiveTheme}
                userPlan={userPlan}
              />

              {/* Company Rewards — STRICTLY Team Plan Only (synced from HR Admin Portal) */}
              {userPlan === 'team' && (
                <div className="glass-panel p-5 rounded-3xl border border-[var(--border)] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <IconBadge name="gift" tone="rose" size="sm" />
                      <div>
                        <h3 className="text-sm font-bold text-[var(--text)]">
                          Company Rewards
                        </h3>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                          Synced from your organization&apos;s Team Portal. Redeem points for perks managed by your HR Admin.
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-xl bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30 shrink-0">
                      {stats.points.toLocaleString()} pts available
                    </span>
                  </div>

                  {companyRewards.length === 0 ? (
                    <div className="p-6 rounded-2xl border border-dashed border-[var(--border)] text-center text-xs text-[var(--text-muted)]">
                      No company rewards added yet. Check back after your team admin publishes rewards.
                    </div>
                  ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {companyRewards.map((reward: any) => {
                      const reqPts = Math.max(1, Number(reward.pointsRequired) || 1000);
                      const isUnlocked = stats.points >= reqPts;
                      const progress = Math.min(Math.round((stats.points / reqPts) * 100), 100);
                      const rewardVisual = getRewardVisual(reward.type, reward.title);
                      return (
                        <div
                          key={reward.id}
                          className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                            isUnlocked
                              ? 'bg-[var(--accent)]/10 border-[var(--accent)]/40 shadow-sm'
                              : 'bg-[var(--surface-card)] border-[var(--border)] opacity-85'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2.5">
                              <IconBadge name={rewardVisual.name} tone={rewardVisual.tone} size="md" />
                              <div>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md font-mono uppercase bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]">
                                  {reward.type}
                                </span>
                                <h4 className="text-xs font-bold text-[var(--text)] mt-1">{reward.title}</h4>
                              </div>
                            </div>
                            <span className={`text-[11px] font-mono font-bold shrink-0 ${isUnlocked ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`}>
                              {reqPts.toLocaleString()} pts
                            </span>
                          </div>

                          <div className="space-y-2 mt-3">
                            <div className="w-full h-1.5 rounded-full overflow-hidden bg-[var(--track-bg)]">
                              <div
                                className={`h-full transition-all duration-500 ${isUnlocked ? 'bg-[var(--accent)]' : 'bg-[var(--text-muted)]/50'}`}
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)] font-mono">
                              <span>{progress}% done</span>
                              <span className={isUnlocked ? 'text-[var(--accent)] font-bold inline-flex items-center gap-1' : ''}>
                                {isUnlocked ? (
                                  <>
                                    <SolarIcon name="ui-sparkles" tone="current" variant="duotone" size={12} />
                                    <span>Ready to claim</span>
                                  </>
                                ) : (
                                  `${(reqPts - stats.points).toLocaleString()} pts needed`
                                )}
                              </span>
                            </div>
                            {isUnlocked && (
                              <button
                                type="button"
                                onClick={() => handleRedeemReward({ id: reward.id, title: reward.title, pointsRequired: reqPts })}
                                className="w-full mt-1 py-1.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-sm"
                              >
                                Claim Reward ({reqPts.toLocaleString()} pts)
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  )}

                  {/* Claimed History */}
                  {redeemedRewards.length > 0 && (
                    <div className="pt-3 border-t border-[var(--border)] space-y-2">
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Claimed Company Rewards ({redeemedRewards.length})
                      </h4>
                      <div className="space-y-1.5">
                        {redeemedRewards.slice(0, 5).map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl glass-pill border border-[var(--border)] text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <SolarIcon name="check-one" tone="emerald" variant="duotone" size={15} className="shrink-0" />
                              <span className="font-bold text-[var(--text)]">{item.title}</span>
                              <span className="text-[10px] font-mono text-[var(--text-muted)]">
                                (-{item.pointsSpent.toLocaleString()} pts)
                              </span>
                            </div>
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                              {item.code}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Personal Milestones (All Plans) + Private Self-Rewards (Trial & Pro Personal) */}
              <PersonalMilestonesPanel
                stats={stats}
                theme={effectiveTheme}
                userPlan={userPlan}
                showSelfRewards={userPlan !== 'team'}
                onSpendPoints={(pts, title) => {
                  setStats((prev) => ({ ...prev, points: Math.max(0, prev.points - pts) }));
                  showToastMessage(`Celebrated "${title}" (-${pts.toLocaleString()} pts)!`, 4000);
                }}
                onOpenUpgrade={openUpgradeModal}
              />
            </div>
          )}

          {/* TAB 8: CORPORATE HR DASHBOARD & PORTAL */}
          {activeTab === 'HR_PORTAL' && (
            <div className="relative z-10 w-full max-w-2xl mx-auto space-y-5">
              <AdminDashboard
                theme={effectiveTheme}
                userPlan={userPlan}
                onToggleTheme={handleToggleTheme}
                onBackToApp={() => setActiveTab('TIMER')}
                onUpgradeClick={() => openUpgradeModal('HR Corporate Portal & Seats')}
                eapHelplineUrl={settings.eapHelplineUrl}
                onSaveEapUrl={(url) => handleSaveSettings({ ...settings, eapHelplineUrl: url })}
              />
            </div>
          )}

          {/* TAB 9: SETTINGS & PREFERENCES */}
          {activeTab === 'SETTINGS' && (
            <SettingsTab
              settings={settings}
              orbConfig={orbConfig}
              onSaveSettings={handleSaveSettings}
              onOrbConfigChange={handleOrbConfigChange}
              onOrbReset={handleOrbReset}
              onOpenOrbMixer={() => setActiveTab('BACKGROUND_COLOR')}
            />
          )}

          {/* TAB 10: BACKGROUND ORB & LIVE FULL-VIEW COLOR MIXER */}
          {/* TAB 11: CALENDAR & NOTES */}
          {activeTab === 'CALENDAR' && (
            <CalendarTab theme={effectiveTheme} />
          )}

          {/* TAB 10: BACKGROUND ORB & LIVE FULL-VIEW COLOR MIXER */}
          {activeTab === 'BACKGROUND_COLOR' && (
            <div className="relative z-10 flex-1 flex flex-col justify-between items-center w-full max-w-2xl mx-auto py-2 my-auto">
              {/* Header Card */}
              <div className="w-full flex items-center justify-between glass-panel p-3.5 rounded-2xl mb-auto">
                <div className="flex items-center gap-3">
                  <IconBadge name="platte" tone="pink" size="md" />
                  <div>
                    <h1 className="text-lg font-black tracking-tight text-[var(--text)]">
                      Theme & Background Color
                    </h1>
                    <p className="text-xs text-[var(--text-muted)]">
                      Pick a color you like for the background and buttons
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleOrbReset}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <SolarIcon name="ui-restart" tone="current" variant="linear" size={14} />
                  <span>Reset Color</span>
                </button>
              </div>

              {/* The center is completely unobstructed so the 3D Orb is 100% visible with zero text */}
              <div className="flex-1 w-full min-h-[340px] pointer-events-none" />

              {/* Floating Bottom Ambient Color Mixer Bar */}
              <div className="w-full mt-auto">
                <BackgroundColorMixer
                  hue={orbConfig.hue}
                  saturation={orbConfig.saturation}
                  glow={orbConfig.glow}
                  theme={effectiveTheme}
                  onChange={handleOrbConfigChange}
                  onReset={handleOrbReset}
                />
              </div>
            </div>
          )}
          </TabErrorBoundary>
        </main>
      </div>

      {/* ═══════════════════════════════════════════════
           STRICT BREAK MODE GUARD DIALOG
         ═══════════════════════════════════════════════ */}
      {strictBreakWarning && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="strict-break-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setStrictBreakWarning(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in"
        >
          <div className="glass-modal p-6 rounded-3xl max-w-md w-full shadow-2xl space-y-4 border border-rose-500/35 animate-in zoom-in-95">
            <div className="flex justify-center">
              <IconBadge name="protect" tone="rose" size="lg" />
            </div>
            <div className="text-center space-y-2">
              <h3 id="strict-break-title" className="text-base font-bold text-[var(--text)]">
                Strict Break Mode Active
              </h3>
              <p className="text-sm text-[var(--text-muted)]">
                You still have <span className="font-mono font-bold text-[var(--text)]">{formatTime(timers.BREAK.remainingSec)}</span> left in your recovery break. Stepping away helps prevent eye strain and burnout.
              </p>
            </div>
            <div className="flex items-center space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setStrictBreakWarning(null)}
                className="flex-1 py-2.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold shadow-lg transition-all cursor-pointer"
              >
                Keep Resting
              </button>
              <button
                type="button"
                onClick={strictBreakWarning.onConfirm}
                className="flex-1 py-2.5 rounded-xl border border-rose-500/35 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer"
              >
                {strictBreakWarning.actionLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════
           CONFIRMATION DIALOG: Switch Active Mode
         ═══════════════════════════════════════════════ */}
      {confirmSwitch && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="switch-timer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCancelSwitch();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in"
        >
          <div className="glass-modal p-6 rounded-3xl max-w-md w-full shadow-2xl space-y-4 border border-[var(--border)] animate-in zoom-in-95">
            <div className="flex justify-center">
              <IconBadge name="time" tone="indigo" size="lg" />
            </div>
            <div className="text-center space-y-2">
              <h3 id="switch-timer-title" className="text-base font-bold text-[var(--text)]">Switch Active Timer?</h3>
              <p className="text-sm text-[var(--text-muted)]">
                Pause {confirmSwitch.currentMode === 'FOCUS' ? 'Focus' : confirmSwitch.currentMode === 'BREAK' ? 'Break' : 'Lunch'} and start {confirmSwitch.newMode === 'FOCUS' ? 'Focus' : confirmSwitch.newMode === 'BREAK' ? 'Break' : 'Lunch'}?
              </p>
            </div>
            <div className="flex items-center space-x-3 pt-2">
              <button
                type="button"
                onClick={handleCancelSwitch}
                className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-xs font-bold text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSwitch}
                className="flex-1 py-2.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold shadow-lg transition-all cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════
           MODALS (Checkpoints & Upgrade Modal)
         ═══════════════════════════════════════════════ */}
      <FocusCheckpointModal
        isOpen={isCheckpointOpen}
        theme={effectiveTheme}
        onSaveCheckpoint={handleSaveCheckpoint}
        onSkip={() => {
          setIsCheckpointOpen(false);
          setDisplayedMode('BREAK');
          handleStartTimer('BREAK');
        }}
      />

      <UpgradeModal
        isOpen={isUpgradeModalOpen}
        theme={effectiveTheme}
        currentPlan={userPlan}
        entitlement={entitlement}
        targetFeature={upgradeTargetFeature}
        onClose={() => setIsUpgradeModalOpen(false)}
        onEntitlementUpdated={handleEntitlementUpdated}
      />
    </div>
  );
}
