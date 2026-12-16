import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  UsersThree,
  Drop,
  Trophy,
  TrendUp,
  Sparkle,
  Plus,
  CheckCircle,
  ArrowLeft,
  ArrowsClockwise,
  PencilSimple,
  Trash,
  LockSimple,
  UserCheck,
  DownloadSimple,
  Heart,
  ArrowSquareOut,
  Crown,
  User,
} from '@phosphor-icons/react';
import { AppTheme, UserPlan } from '../types';
import { IconBadge, getRewardVisual } from './ui/IconBadge';

export const getRewardIcon = (type: string, title: string = '') => {
  const { icon: Icon, tone } = getRewardVisual(type, title);
  return <IconBadge icon={Icon} tone={tone} size="md" />;
};

interface AdminDashboardProps {
  theme: AppTheme;
  userPlan?: UserPlan;
  onToggleTheme: () => void;
  onBackToApp: () => void;
  onUpgradeClick?: () => void;
  eapHelplineUrl?: string;
  onSaveEapUrl?: (url: string) => void;
}

export interface RewardItem {
  id: string;
  title: string;
  pointsRequired: number;
  type: string;
}

interface HRData {
  companyName: string;
  totalSeats: number;
  activeSeats: number;
  teamWellnessScore: number;
  monthlyHydrationAvgMl: number;
  anonymizedStats: {
    averageBreaksPerDay: number;
    averageFocusSessionMins: number;
    totalBreaksCompletedThisMonth: number;
  };
  rewardsActive: RewardItem[];
}

const REWARDS_CACHE_KEY = 'pausepulse_hr_rewards_cache';
const HR_AUTH_TOKEN_KEY = 'pausepulse_hr_auth_token';
const HR_AUTH_USER_KEY = 'pausepulse_hr_auth_user';
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || 'http://127.0.0.1:5000';

interface AuthenticatedAdminUser {
  id: string;
  name: string;
  email: string;
  role: 'EMPLOYEE' | 'HR_ADMIN' | 'SUPER_ADMIN';
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  theme,
  userPlan = 'trial',
  onBackToApp,
  onUpgradeClick,
  eapHelplineUrl,
  onSaveEapUrl,
}) => {
  const isDark = theme === 'dark';
  const [data, setData] = useState<HRData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(HR_AUTH_TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [authUser, setAuthUser] = useState<AuthenticatedAdminUser | null>(() => {
    try {
      const raw = sessionStorage.getItem(HR_AUTH_USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [localEapUrl, setLocalEapUrl] = useState<string>(eapHelplineUrl || '');
  const [eapSaved, setEapSaved] = useState<boolean>(false);

  useEffect(() => {
    if (eapHelplineUrl !== undefined) {
      setLocalEapUrl(eapHelplineUrl);
    }
  }, [eapHelplineUrl]);

  const [eapError, setEapError] = useState<string | null>(null);

  const handleSaveEap = () => {
    const trimmed = localEapUrl.trim();
    if (trimmed && !/^https?:\/\/.+/i.test(trimmed)) {
      setEapError('URL must start with https:// or http://');
      return;
    }
    setEapError(null);
    onSaveEapUrl?.(trimmed);
    setEapSaved(true);
    setTimeout(() => setEapSaved(false), 2500);
  };

  // Role is derived strictly from server-authenticated JWT user, never a UI toggle
  const userRole: 'HR_ADMIN' | 'EMPLOYEE' =
    authUser && (authUser.role === 'HR_ADMIN' || authUser.role === 'SUPER_ADMIN')
      ? 'HR_ADMIN'
      : 'EMPLOYEE';

  // Reward Form States (for both Add and Edit)
  const [showRewardModal, setShowRewardModal] = useState<boolean>(false);
  const [editingReward, setEditingReward] = useState<RewardItem | null>(null);
  const [rewardTitle, setRewardTitle] = useState<string>('');
  const [rewardPoints, setRewardPoints] = useState<string>('1000');
  const [rewardType, setRewardType] = useState<string>('VOUCHER');

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setAuthUser(null);
    setData(null);
    setAuthError(null);
    try {
      sessionStorage.removeItem(HR_AUTH_TOKEN_KEY);
      sessionStorage.removeItem(HR_AUTH_USER_KEY);
    } catch {}
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigningIn(true);
    setAuthError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.token || !json.user) {
        setAuthError(json.error || 'Invalid email or password.');
        setSigningIn(false);
        return;
      }

      if (json.user.role !== 'HR_ADMIN' && json.user.role !== 'SUPER_ADMIN') {
        setAuthError('Access denied: This account does not have Team Admin privileges.');
        setSigningIn(false);
        return;
      }

      try {
        sessionStorage.setItem(HR_AUTH_TOKEN_KEY, json.token);
        sessionStorage.setItem(HR_AUTH_USER_KEY, JSON.stringify(json.user));
      } catch {}
      setAuthToken(json.token);
      setAuthUser(json.user);
      setLoginPassword('');
    } catch {
      setAuthError('Cannot reach authentication server. Start the backend server or check your connection.');
    } finally {
      setSigningIn(false);
    }
  };

  const fetchHRData = async (tokenOverride?: string | null) => {
    const activeToken = tokenOverride !== undefined ? tokenOverride : authToken;
    if (!activeToken) {
      setData(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setAuthError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/hr/dashboard`, {
        headers: {
          Authorization: `Bearer ${activeToken}`,
        },
      });
      if (res.ok) {
        const json = await res.json();
        const cached = localStorage.getItem(REWARDS_CACHE_KEY);
        if (cached) {
          json.rewardsActive = JSON.parse(cached);
        }
        setData(json);
      } else if (res.status === 401 || res.status === 403) {
        const errJson = await res.json().catch(() => ({}));
        handleSignOut();
        setAuthError(errJson.error || 'Your session expired or lacks Team Admin permissions.');
      } else {
        setAuthError('Unable to load Team Portal metrics from the server.');
        setData(null);
      }
    } catch {
      setAuthError('Cannot connect to the Team Portal server. Please check your connection.');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHRData(authToken);
  }, [authToken]);

  const saveRewardsToCache = (rewards: RewardItem[]) => {
    try {
      localStorage.setItem(REWARDS_CACHE_KEY, JSON.stringify(rewards));
    } catch {
      // Ignore
    }
  };

  // Open modal in Create mode
  const handleOpenAddModal = () => {
    if (userRole !== 'HR_ADMIN') {
      showToast('Permission denied: Only HR Administrators can add rewards.');
      return;
    }
    setEditingReward(null);
    setRewardTitle('');
    setRewardPoints('1000');
    setRewardType('VOUCHER');
    setShowRewardModal(true);
  };

  // Open modal in Edit mode
  const handleOpenEditModal = (reward: RewardItem) => {
    if (userRole !== 'HR_ADMIN') {
      showToast('Permission denied: Employees cannot edit company rewards.');
      return;
    }
    setEditingReward(reward);
    setRewardTitle(reward.title);
    setRewardPoints(reward.pointsRequired.toString());
    setRewardType(reward.type);
    setShowRewardModal(true);
  };

  // Delete Reward (HR only)
  const handleDeleteReward = (id: string, title: string) => {
    if (userRole !== 'HR_ADMIN') {
      showToast('Permission denied: Employees cannot delete company rewards.');
      return;
    }

    if (!data) return;

    const updated = data.rewardsActive.filter((r) => r.id !== id);
    setData({
      ...data,
      rewardsActive: updated,
    });
    saveRewardsToCache(updated);
    showToast(`Deleted reward: "${title}"`);
  };

  // Save Reward (Handles both Add and Edit)
  const handleSaveReward = (e: React.FormEvent) => {
    e.preventDefault();

    if (userRole !== 'HR_ADMIN') {
      showToast('Permission denied: Employees cannot modify rewards.');
      return;
    }

    if (!rewardTitle.trim() || !data) return;

    const pts = parseInt(rewardPoints, 10) || 1000;

    let updatedList: RewardItem[];

    if (editingReward) {
      // Update existing reward
      updatedList = data.rewardsActive.map((r) =>
        r.id === editingReward.id
          ? { ...r, title: rewardTitle.trim(), pointsRequired: pts, type: rewardType }
          : r
      );
      showToast(`Updated reward: "${rewardTitle.trim()}"`);
    } else {
      // Add new reward
      const newRew: RewardItem = {
        id: 'rew_' + Date.now(),
        title: rewardTitle.trim(),
        pointsRequired: pts,
        type: rewardType,
      };
      updatedList = [...data.rewardsActive, newRew];
      showToast(`Added new reward: "${rewardTitle.trim()}"`);
    }

    setData({ ...data, rewardsActive: updatedList });
    saveRewardsToCache(updatedList);
    setShowRewardModal(false);
    setEditingReward(null);
  };

  const handleExportCSV = () => {
    if (userPlan && userPlan !== 'team') {
      showToast('Export CSV Reports is available on the Pro Yearly & Team Plan.');
      onUpgradeClick?.();
      return;
    }

    if (!data) return;

    // Generate CSV content
    const headers = 'Date,Company Name,Active Seats,Total Seats,Team Participation,Avg Hydration (ml),Total Breaks This Month\n';
    const row = `${new Date().toISOString().split('T')[0]},"${data.companyName}",${data.activeSeats},${data.totalSeats},${data.teamWellnessScore}%,${data.monthlyHydrationAvgMl},${data.anonymizedStats.totalBreaksCompletedThisMonth}\n`;

    const blob = new Blob([headers + row], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `pausepulse-wellness-report-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('Downloaded pausepulse-wellness-report.csv');
  };

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col font-['Inter',sans-serif] space-y-5 transition-colors duration-300 text-[var(--text)]">
      {/* ── Top Header Navigation ────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)] mb-2">
        <div className="flex items-center space-x-3 min-w-0">
          <button
            type="button"
            onClick={onBackToApp}
            className="px-3 py-1.5 rounded-xl border border-[var(--border)] glass-pill flex items-center space-x-1.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] transition-all cursor-pointer shrink-0"
          >
            <ArrowLeft size={15} weight="bold" />
            <span>Back to App</span>
          </button>
          <div className="min-w-0">
            <h1 className="text-base font-extrabold tracking-tight whitespace-nowrap truncate text-[var(--text)]">
              Team & Rewards Portal
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Team Activity Summary & Company Rewards
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Verified Server Role Badge & Sign Out */}
          {authToken && authUser && (
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center gap-1.5">
                <UserCheck size={14} weight="duotone" />
                <span>{authUser.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Team Admin'}</span>
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="px-2.5 py-1.5 rounded-xl border border-[var(--border)] glass-pill text-xs font-semibold text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          )}

          {/* Export CSV Report Button */}
          {authToken && data && (
            <button
              type="button"
              onClick={handleExportCSV}
              className={`px-3 py-1.5 rounded-xl border flex items-center space-x-1.5 text-xs font-bold transition-all cursor-pointer ${
                userPlan === 'team'
                  ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/35 hover:bg-emerald-600/25'
                  : 'glass-pill border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-2)]'
              }`}
              title={userPlan === 'team' ? 'Export CSV Wellness Report' : 'Export CSV (Team Plan Feature)'}
            >
              <DownloadSimple size={14} weight="bold" />
              <span>Export CSV</span>
              {userPlan && userPlan !== 'team' && (
                <span className="inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-400 font-bold ml-1">
                  <LockSimple size={10} weight="duotone" />
                  Team
                </span>
              )}
            </button>
          )}

          {authToken && (
            <button
              type="button"
              onClick={() => fetchHRData()}
              className="p-2 rounded-xl border border-[var(--border)] glass-pill text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-all cursor-pointer"
              title="Refresh HR Data"
              aria-label="Refresh HR Data"
            >
              <ArrowsClockwise size={15} weight="bold" className={loading ? 'animate-spin' : ''} />
            </button>
          )}
        </div>
      </div>

      {/* Floating Toast Message */}
      {toastMessage && (
        <div className="mb-3 p-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center gap-2 shadow-lg animate-in slide-in-from-top duration-200">
          <Sparkle size={15} weight="duotone" />
          <span>{toastMessage}</span>
        </div>
      )}

      {userPlan !== 'team' ? (
        <div className="glass-panel p-8 rounded-3xl border border-[var(--border)] text-center space-y-4 shadow-md">
          <div className="flex justify-center">
            <IconBadge icon={LockSimple} tone="amber" size="xl" />
          </div>
          <div>
            <h2 className="text-base font-black text-[var(--text)]">Team Plan Required</h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm mx-auto">
              The Team & Rewards Portal requires an active, server-verified Team license.
            </p>
          </div>
          {onUpgradeClick && (
            <button
              type="button"
              onClick={onUpgradeClick}
              className="px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold shadow-md cursor-pointer"
            >
              Upgrade or Activate Team License
            </button>
          )}
        </div>
      ) : !authToken ? (
        <div className="glass-panel p-6 rounded-3xl border border-[var(--border)] max-w-md mx-auto w-full space-y-4 shadow-md">
          <div className="text-center space-y-1.5">
            <div className="flex justify-center mb-2">
              <IconBadge icon={ShieldCheck} tone="indigo" size="lg" />
            </div>
            <h2 className="text-base font-black text-[var(--text)]">Team Admin Sign-In</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Sign in with your server-verified HR Admin account to access team metrics and manage rewards.
            </p>
          </div>

          <form onSubmit={handleSignIn} className="space-y-3">
            <div>
              <label className="text-[11px] font-bold block mb-1 text-[var(--text)]">Admin Email</label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@company.com"
                className="w-full rounded-xl px-3 py-2 text-xs border border-[var(--border)] glass-pill text-[var(--text)] focus:outline-hidden focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold block mb-1 text-[var(--text)]">Password</label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl px-3 py-2 text-xs border border-[var(--border)] glass-pill text-[var(--text)] focus:outline-hidden focus:border-[var(--accent)]"
              />
            </div>

            {authError && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-[11px] font-semibold">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="w-full py-2.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold shadow-md cursor-pointer disabled:opacity-50"
            >
              {signingIn ? 'Verifying Credentials…' : 'Sign In to Team Portal'}
            </button>
          </form>
        </div>
      ) : loading ? (
        <div className="flex-1 flex items-center justify-center py-12">
          <div className="text-center space-y-2">
            <ArrowsClockwise size={30} weight="bold" className="text-indigo-500 animate-spin mx-auto" />
            <p className="text-xs text-[var(--text-muted)]">Loading HR Admin Analytics...</p>
          </div>
        </div>
      ) : !data ? (
        <div className="glass-panel p-6 rounded-3xl border border-[var(--border)] max-w-md mx-auto w-full text-center space-y-3 shadow-md">
          <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
            {authError || 'Could not load Team Portal data from server.'}
          </p>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => fetchHRData()}
              className="px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-bold cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 rounded-xl border border-[var(--border)] glass-pill text-xs font-semibold text-[var(--text)] cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Company Overview Header Card */}
          <div className="glass-panel p-5 rounded-3xl border border-[var(--border)] relative overflow-hidden transition-colors shadow-md">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  Company Workspace
                </span>
                <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)]">{data?.companyName}</h2>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full glass-pill border border-[var(--border)] text-[var(--text-muted)] font-bold">
                    {userRole === 'HR_ADMIN' ? (
                      <>
                        <Crown size={12} weight="duotone" className="text-amber-500" />
                        <span>Viewing as Team Admin</span>
                      </>
                    ) : (
                      <>
                        <User size={12} weight="duotone" />
                        <span>Viewing as Team Member (Read-Only)</span>
                      </>
                    )}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-3xl font-black font-mono text-emerald-500 dark:text-emerald-400">
                  {data?.teamWellnessScore}%
                </span>
                <p className="text-xs font-medium text-[var(--text-muted)]">Team Participation</p>
              </div>
            </div>
          </div>

          {/* Key Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Active Seats */}
            <div className="glass-2 p-4 rounded-2xl border border-[var(--border)] transition-colors">
              <div className="flex items-center justify-between mb-2">
                <IconBadge icon={UsersThree} tone="indigo" size="xs" />
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-500/25">
                  {data?.activeSeats} / {data?.totalSeats} Seats
                </span>
              </div>
              <div className="text-lg font-extrabold font-mono text-[var(--text)]">{data?.activeSeats} Active Members</div>
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                Team Plan Seats
              </div>
            </div>

            {/* Hydration Avg */}
            <div className="glass-2 p-4 rounded-2xl border border-[var(--border)] transition-colors">
              <div className="flex items-center justify-between mb-2">
                <IconBadge icon={Drop} tone="cyan" size="xs" />
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-bold border border-cyan-500/25">
                  Daily Water
                </span>
              </div>
              <div className="text-lg font-extrabold font-mono text-cyan-700 dark:text-cyan-400">{data?.monthlyHydrationAvgMl} ml/day</div>
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                Team Daily Water Average
              </div>
            </div>

            {/* Breaks Completed */}
            <div className="glass-2 p-4 rounded-2xl border border-[var(--border)] transition-colors">
              <div className="flex items-center justify-between mb-2">
                <IconBadge icon={TrendUp} tone="emerald" size="xs" />
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-500/25">
                  Monthly Total
                </span>
              </div>
              <div className="text-lg font-extrabold font-mono text-emerald-700 dark:text-emerald-400">
                {data?.anonymizedStats.totalBreaksCompletedThisMonth}
              </div>
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                Short Breaks Taken This Month
              </div>
            </div>
          </div>

          {/* Active Company Rewards Panel */}
          <div className="glass-panel p-5 rounded-3xl border border-[var(--border)] space-y-4 shadow-md">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center space-x-2">
                <IconBadge icon={Trophy} tone="amber" size="xs" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text)]">Company Rewards</h3>
              </div>

              {/* Add Reward Button — Admin Only */}
              {userRole === 'HR_ADMIN' ? (
                <button
                  type="button"
                  onClick={handleOpenAddModal}
                  className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-bold hover:opacity-90 transition-all cursor-pointer shadow-sm"
                >
                  <Plus size={14} weight="bold" />
                  <span>Add Reward</span>
                </button>
              ) : (
                <span className="flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)] glass-pill px-2.5 py-1 rounded-lg border border-[var(--border)]">
                  <LockSimple size={13} weight="duotone" className="text-amber-600 dark:text-amber-400" />
                  <span>Admin Only</span>
                </span>
              )}
            </div>

            {/* Member Banner Notice */}
            {userRole === 'EMPLOYEE' && (
              <div className="mb-3 p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-700 dark:text-indigo-300 text-xs flex items-center gap-2">
                <LockSimple size={16} weight="duotone" className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>
                  <strong>Member View:</strong> You can view company rewards here. Finish breaks and drink water to earn points toward these rewards!
                </span>
              </div>
            )}

            {/* Rewards Cards List */}
            {data?.rewardsActive.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-[var(--border)] text-center text-xs text-[var(--text-muted)]">
                No company rewards configured yet. {userRole === 'HR_ADMIN' ? 'Click "Add Reward" above to create one.' : ''}
              </div>
            ) : (
            <div className="space-y-2">
              {data?.rewardsActive.map((rew) => (
                <div
                  key={rew.id}
                  className="flex items-center justify-between p-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-card)] hover:border-[var(--accent)]/50 transition-all"
                >
                  <div className="flex items-center space-x-3">
                    {getRewardIcon(rew.type, rew.title)}
                    <div>
                      <div className="text-xs font-bold text-[var(--text)]">{rew.title}</div>
                      <div className="text-[10px] text-[var(--text-muted)]">Type: {rew.type}</div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-mono font-bold text-amber-700 dark:text-amber-400 bg-amber-500/15 px-2.5 py-1 rounded-lg border border-amber-500/25">
                      {rew.pointsRequired.toLocaleString()} pts
                    </span>

                    {/* Edit and Delete Buttons — ONLY VISIBLE AND ACCESSIBLE TO HR_ADMIN */}
                    {userRole === 'HR_ADMIN' && (
                      <div className="flex items-center space-x-1 pl-2 border-l border-[var(--border)]">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(rew)}
                          className="p-1.5 rounded-lg border border-[var(--border)] glass-pill hover:bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                          title={`Edit "${rew.title}"`}
                        >
                          <PencilSimple size={14} weight="duotone" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete company reward "${rew.title}"?`)) {
                              handleDeleteReward(rew.id, rew.title);
                            }
                          }}
                          className="p-1.5 rounded-lg border border-[var(--border)] glass-pill hover:bg-rose-500/20 hover:text-rose-600 dark:hover:text-rose-400 text-[var(--text-muted)] transition-colors cursor-pointer"
                          title={`Delete "${rew.title}"`}
                        >
                          <Trash size={14} weight="duotone" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>

          {/* Support Link Configuration (Admin Only) */}
          {userRole === 'HR_ADMIN' && (
          <div className="glass-panel p-5 rounded-3xl border border-[var(--border)] space-y-3 shadow-md">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <IconBadge icon={Heart} tone="rose" size="xs" />
                <div>
                  <h3 className="text-xs font-bold text-[var(--text)]">Company Support Link</h3>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    Add a private support website link for your team members
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 font-mono">
                Admin Only
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                type="url"
                placeholder="https://your-company-support.com"
                value={localEapUrl}
                onChange={(e) => setLocalEapUrl(e.target.value)}
                className="flex-1 rounded-xl px-3 py-2 text-xs font-mono glass-panel border border-[var(--border)] text-[var(--text)] focus:outline-hidden focus:border-[var(--accent)]"
              />
              <button
                type="button"
                onClick={handleSaveEap}
                className="px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
              >
                <CheckCircle size={15} weight="duotone" />
                <span>{eapSaved ? 'Saved!' : 'Save Link'}</span>
              </button>
            </div>
            {eapError && (
              <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{eapError}</p>
            )}
            {eapHelplineUrl && /^https?:\/\//i.test(eapHelplineUrl) && (
              <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 pt-0.5">
                <span>Active link for employees:</span>
                <a
                  href={eapHelplineUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--accent)] hover:underline flex items-center gap-1 font-mono"
                >
                  {eapHelplineUrl}
                  <ArrowSquareOut size={13} weight="bold" />
                </a>
              </div>
            )}
          </div>
          )}

          {/* Privacy Guarantee Notice */}
          <div className="p-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-card)] flex items-center space-x-2.5 text-xs text-[var(--text-muted)]">
            <ShieldCheck size={18} weight="duotone" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              <strong>Privacy Guaranteed:</strong> HR Dashboards only show aggregate company health metrics.
              Individual employee logs, keystrokes, and screens are strictly private.
            </span>
          </div>
        </div>
      )}

      {/* Add / Edit Reward Modal */}
      {showRewardModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowRewardModal(false);
              setEditingReward(null);
            }
          }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in"
        >
          <div className="w-full max-w-sm rounded-3xl p-6 space-y-4 border border-[var(--border)] glass-modal shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold flex items-center gap-1.5 text-[var(--text)]">
                <Trophy size={16} weight="duotone" className="text-amber-500" />
                <span>{editingReward ? 'Edit Company Reward' : 'Add New Company Reward'}</span>
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-400">
                HR Admin
              </span>
            </div>

            <form onSubmit={handleSaveReward} className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold block mb-1 text-[var(--text)]">
                  Reward Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. $25 Amazon Gift Card"
                  value={rewardTitle}
                  onChange={(e) => setRewardTitle(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-xs border border-[var(--border)] glass-pill text-[var(--text)] focus:outline-hidden focus:border-[var(--accent)]"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold block mb-1 text-[var(--text)]">
                  Points Required
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="e.g. 1500"
                  value={rewardPoints}
                  onChange={(e) => setRewardPoints(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-xs border border-[var(--border)] glass-pill text-[var(--text)] focus:outline-hidden focus:border-[var(--accent)] font-mono"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold block mb-1 text-[var(--text)]">
                  Reward Category / Type
                </label>
                <select
                  value={rewardType}
                  onChange={(e) => setRewardType(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-xs border border-[var(--border)] glass-pill text-[var(--text)] bg-[var(--surface-solid)] focus:outline-hidden focus:border-[var(--accent)]"
                >
                  <option value="VOUCHER">Voucher / Gift Card</option>
                  <option value="PERK">Wellness Leave / Day Off</option>
                  <option value="HARDWARE">Ergonomic Equipment / Desk</option>
                  <option value="BADGE">Recognition & Badge</option>
                </select>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => {
                    setShowRewardModal(false);
                    setEditingReward(null);
                  }}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border border-[var(--border)] glass-pill text-[var(--text)] hover:bg-[var(--surface-2)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center space-x-1.5 px-4 py-1.5 rounded-xl text-xs bg-[var(--accent)] text-[var(--accent-contrast)] font-bold cursor-pointer hover:opacity-90 active:scale-95 shadow-sm"
                >
                  <CheckCircle size={15} weight="duotone" />
                  <span>{editingReward ? 'Update Reward' : 'Save Reward'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
