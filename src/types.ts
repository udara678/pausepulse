export interface UserStats {
  points: number;
  streakDays: number;
  waterIntakeMl: number;
  waterTargetMl: number;
  breaksCompleted: number;
  breaksTarget: number;
  activeMinutes: number;
  lastCheckpointNote?: string;
  lastCheckpointTime?: string;
  lastActiveDate?: string;          // YYYY-MM-DD for daily midnight reset
  lastActivityLoggedDate?: string;  // YYYY-MM-DD for real streak tracking
}

export type SoundTone = 'chime' | 'splash' | 'zen' | 'bell' | 'marimba' | 'digital' | 'custom';
export type AppTheme = 'dark' | 'light';
export type TimerMode = 'FOCUS' | 'BREAK' | 'LUNCH';
export type UserPlan = 'trial' | 'pro' | 'team';

export interface PlanFeatureLimits {
  customTimer: boolean;
  fullMoodCoach: boolean;
  allTiers: boolean;
  detailedAnalytics: boolean;
  bubbleGame: boolean;
  hrDashboard: boolean;
  exportReports: boolean;
}

export const PLAN_LIMITS: Record<UserPlan, PlanFeatureLimits> = {
  trial: {
    customTimer: false,
    fullMoodCoach: false,
    allTiers: false,
    detailedAnalytics: false,
    bubbleGame: false,
    hrDashboard: false,
    exportReports: false,
  },
  pro: {
    customTimer: true,
    fullMoodCoach: true,
    allTiers: true,
    detailedAnalytics: true,
    bubbleGame: true,
    hrDashboard: false,
    exportReports: false,
  },
  team: {
    customTimer: true,
    fullMoodCoach: true,
    allTiers: true,
    detailedAnalytics: true,
    bubbleGame: true,
    hrDashboard: true,
    exportReports: true,
  },
};

export type TimerStatus = 'idle' | 'running' | 'paused';

export interface ModeTimerState {
  durationSec: number;
  endTimestamp: number | null;
  remainingSec: number;
  status: TimerStatus;
}

export type AllTimersState = Record<TimerMode, ModeTimerState>;

export type ActiveNavTab =
  | 'HOME'
  | 'TIMER'
  | 'BREAKS'
  | 'HYDRATION'
  | 'MOOD'
  | 'BREATHING'
  | 'GAMES'
  | 'ANALYTICS'
  | 'REWARDS'
  | 'ACHIEVEMENTS'
  | 'HR_PORTAL'
  | 'SETTINGS'
  | 'BACKGROUND_COLOR'
  | 'CALENDAR';

export interface Settings {
  hydrationIntervalMins: number;
  breakIntervalMins: number;      // Focus session duration (e.g., 25 mins)
  breakDurationMins: number;      // Active break duration (e.g., 3 mins)
  lunchBreakMins: number;         // Dedicated Lunch break duration (e.g., 45 mins)
  eyeRestIntervalMins: number;
  soundEnabled: boolean;
  strictMode: boolean;
  autoMuteInMeetings: boolean;
  waterTargetMl: number;
  selectedTone: SoundTone;
  theme: 'dark' | 'light' | 'system';
  reduceMotion: boolean;          // Pauses 3D planet animation
  customSoundUrl?: string;
  customSoundName?: string;
  eapHelplineUrl?: string;        // Configurable Employee Assistance / Helpline URL
  orbHue?: number;                // 3D Background Orb Hue (0-360)
  orbSaturation?: number;         // 3D Background Orb Saturation (0.2-2.0)
  orbGlow?: number;               // 3D Background Orb Glow Intensity (0.5-2.0)
}

export interface CompletedActivityLog {
  id: string;
  moodId: string;
  activityId: string;
  activityTitle: string;
  timestamp: number;
}

export interface VerifiedEntitlement {
  plan: UserPlan;
  status: 'active' | 'trial' | 'expired' | 'revoked';
  email?: string;
  keyPrefix?: string;
  expiresAt?: string | null;
  offlineGrace?: boolean;
  deviceId: string;
  maxDevices?: number;
  activeDevices?: number;
  error?: string;
}

declare global {
  interface Window {
    electronAPI?: {
      getIdleTime: () => Promise<number>;
      sendNotification: (title: string, body: string, icon?: string, silent?: boolean) => Promise<boolean>;
      minimizeWindow: () => void;
      toggleMaximizeWindow?: () => void;
      hideWindow: () => void;
      closeWindow: () => void;
      onIdleStateChange: (callback: (data: { idleTime: number; isIdle: boolean }) => void) => (() => void) | void;
      getEntitlement?: () => Promise<VerifiedEntitlement>;
      refreshEntitlement?: () => Promise<VerifiedEntitlement>;
      activateLicense?: (key: string) => Promise<VerifiedEntitlement>;
      deactivateLicense?: () => Promise<VerifiedEntitlement>;
      startCheckout?: (plan: 'monthly' | 'yearly' | 'team') => Promise<{ ok: boolean; error?: string }>;
    };
  }
}
