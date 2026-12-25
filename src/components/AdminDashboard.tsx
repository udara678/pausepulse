import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Sparkle,
  Plus,
  CheckCircle,
  ArrowLeft,
  ArrowsClockwise,
  PencilSimple,
  Trash,
  UserCheck,
  DownloadSimple,
  ArrowSquareOut,
  Crown,
  Key,
} from '@phosphor-icons/react';
import { AppTheme, UserPlan } from '../types';
import { IconBadge, FilledIcon, getRewardVisual } from './ui/IconBadge';
import { getTeamConfig, setupTeamWorkspace } from '../utils/entitlementClient';

export const getRewardIcon = (type: string, title: string = '') => {
  const { name, tone } = getRewardVisual(type, title);
  return <IconBadge name={name} tone={tone} size="md" />;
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
  description?: string;
  pointsRequired: number;
  type: string;
}

interface ConnectedDeviceItem {
  id: string;
  deviceName: string;
  deviceIdShort: string;
  lastSeenAt: string;
  connectedAt: string;
}

interface HRData {
  companyId?: string;
  companyName: string;
  eapHelplineUrl?: string;
  totalSeats: number;
  activeSeats: number;
  teamWellnessScore: number;
  monthlyHydrationAvgMl: number;
  anonymizedStats: {
    averageBreaksPerDay: number;
    averageFocusSessionMins: number;
    totalBreaksCompletedThisMonth: number;
  };
  connectedDevices: ConnectedDeviceItem[];
  rewardsActive: RewardItem[];
}

const REWARDS_CACHE_KEY = 'pausepulse_hr_rewards_cache';
const HR_AUTH_TOKEN_KEY = 'pausepulse_hr_auth_token';
const HR_AUTH_USER_KEY = 'pausepulse_hr_auth_user';
const DEFAULT_API_BASE = import.meta.env.PROD ? 'https://api.pausepulse.app' : 'http://127.0.0.1:5000';
const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || DEFAULT_API_BASE;

interface AuthenticatedAdminUser {
  id: string;
  name: string;
  email: string;
  role: 'EMPLOYEE' | 'HR_ADMIN' | 'SUPER_ADMIN';
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  userPlan = 'trial',
  onBackToApp,
  onUpgradeClick,
  eapHelplineUrl,
  onSaveEapUrl,
}) => {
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

  // Workspace bootstrap detection (shows Create Company Workspace for brand-new Team licenses)
  const [authMode, setAuthMode] = useState<'signin' | 'setup'>('signin');
  const [workspaceExists, setWorkspaceExists] = useState<boolean>(true);
  const [setupCompanyName, setSetupCompanyName] = useState('');
  const [setupAdminName, setSetupAdminName] = useState('');

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [localEapUrl, setLocalEapUrl] = useState<string>(eapHelplineUrl || '');
  const [eapSaved, setEapSaved] = useState<boolean>(false);
  const [eapError, setEapError] = useState<string | null>(null);

  // Reward Modal States
  const [showRewardModal, setShowRewardModal] = useState<boolean>(false);
  const [editingReward, setEditingReward] = useState<RewardItem | null>(null);
  const [rewardTitle, setRewardTitle] = useState<string>('');
  const [rewardPoints, setRewardPoints] = useState<string>('1000');
  const [rewardType, setRewardType] = useState<string>('VOUCHER');
  const [savingReward, setSavingReward] = useState<boolean>(false);
  const [removingDeviceId, setRemovingDeviceId] = useState<string | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  useEffect(() => {
    if (eapHelplineUrl !== undefined) {
      setLocalEapUrl(eapHelplineUrl);
    }
  }, [eapHelplineUrl]);

  // Check if a workspace already exists for this Team license when signed out
  useEffect(() => {
    if (userPlan !== 'team' || authToken) return;
    let active = true;
    getTeamConfig().then((cfg) => {
      if (!active) return;
      if (cfg.ok) {
        const hasAdmin = Boolean(cfg.hasAdminAccount);
        setWorkspaceExists(hasAdmin);
        setAuthMode(hasAdmin ? 'signin' : 'setup');
      }
    });
    return () => {
      active = false;
    };
  }, [userPlan, authToken]);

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

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigningIn(true);
    setAuthError(null);

    const res = await setupTeamWorkspace({
      companyName: setupCompanyName.trim(),
      adminName: setupAdminName.trim(),
      email: loginEmail.trim(),
      password: loginPassword,
    });

    setSigningIn(false);
    if (!res.ok || !res.token || !res.user) {
      setAuthError(res.error || 'Could not create company workspace.');
      return;
    }

    try {
      sessionStorage.setItem(HR_AUTH_TOKEN_KEY, res.token);
      sessionStorage.setItem(HR_AUTH_USER_KEY, JSON.stringify(res.user));
    } catch {}
    setAuthToken(res.token);
    setAuthUser(res.user);
    setWorkspaceExists(true);
    setLoginPassword('');
    showToast(`Workspace "${setupCompanyName.trim()}" created! Share your Team Key to connect PCs.`);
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
        const json: HRData = await res.json();
        setData(json);
        if (typeof json.eapHelplineUrl === 'string') {
          setLocalEapUrl(json.eapHelplineUrl);
        }
        try {
          localStorage.setItem(REWARDS_CACHE_KEY, JSON.stringify(json.rewardsActive || []));
        } catch {}
      } else if (res.status === 401 || res.status === 403) {
        const errJson = await res.json().catch(() => ({}));
        handleSignOut();
        setAuthError(errJson.error || 'Your session expired or lacks Team Admin permissions.');
      } else {
        const errJson = await res.json().catch(() => ({}));
        setAuthError(errJson.error || 'Unable to load Team Portal metrics from the server.');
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

  const handleSaveEap = async () => {
    if (!authToken) return;
    const trimmed = localEapUrl.trim();
    if (trimmed && !/^https?:\/\/.+/i.test(trimmed)) {
      setEapError('URL must start with https:// or http://');
      return;
    }
    setEapError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/hr/support-link`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ url: trimmed }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setEapError(err.error || 'Failed to save support link.');
        return;
      }
      onSaveEapUrl?.(trimmed);
      setData((prev) => (prev ? { ...prev, eapHelplineUrl: trimmed } : prev));
      setEapSaved(true);
      showToast('Support link saved and synced to all connected team PCs.');
      setTimeout(() => setEapSaved(false), 2500);
    } catch {
      setEapError('Could not reach server to save support link.');
    }
  };

  const handleOpenAddModal = () => {
    setEditingReward(null);
    setRewardTitle('');
    setRewardPoints('1000');
    setRewardType('VOUCHER');
    setShowRewardModal(true);
  };

  const handleOpenEditModal = (reward: RewardItem) => {
    setEditingReward(reward);
    setRewardTitle(reward.title);
    setRewardPoints(reward.pointsRequired.toString());
    setRewardType(reward.type);
    setShowRewardModal(true);
  };

  const handleSaveReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rewardTitle.trim() || !data || !authToken) return;

    const pts = Math.max(50, parseInt(rewardPoints, 10) || 1000);
    setSavingReward(true);

    try {
      const endpoint = editingReward
        ? `${API_BASE}/api/v1/hr/rewards/${editingReward.id}`
        : `${API_BASE}/api/v1/hr/rewards`;
      const method = editingReward ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          title: rewardTitle.trim(),
          pointsRequired: pts,
          type: rewardType,
        }),
      });

      const saved = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(saved.error || 'Failed to save reward.');
        setSavingReward(false);
        return;
      }

      const updatedList = editingReward
        ? data.rewardsActive.map((r) => (r.id === editingReward.id ? saved : r))
        : [...data.rewardsActive, saved];

      setData({ ...data, rewardsActive: updatedList });
      try {
        localStorage.setItem(REWARDS_CACHE_KEY, JSON.stringify(updatedList));
      } catch {}
      showToast(
        editingReward
          ? `Updated "${saved.title}" across all team PCs.`
          : `Added "${saved.title}" — now live on all connected team PCs.`
      );
      setShowRewardModal(false);
      setEditingReward(null);
    } catch {
      showToast('Could not connect to server to save reward.');
    } finally {
      setSavingReward(false);
    }
  };

  const handleDeleteReward = async (id: string, title: string) => {
    if (!data || !authToken) return;
    try {
      const res = await fetch(`${API_BASE}/api/v1/hr/rewards/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Failed to delete reward.');
        return;
      }
      const updated = data.rewardsActive.filter((r) => r.id !== id);
      setData({ ...data, rewardsActive: updated });
      try {
        localStorage.setItem(REWARDS_CACHE_KEY, JSON.stringify(updated));
      } catch {}
      showToast(`Deleted "${title}"`);
    } catch {
      showToast('Could not connect to server to delete reward.');
    }
  };

  const handleRemoveDevice = async (device: ConnectedDeviceItem) => {
    if (!data || !authToken) return;
    if (
      !window.confirm(
        `Remove "${device.deviceName}" (${device.deviceIdShort}) from your Team license? This frees 1 seat immediately.`
      )
    ) {
      return;
    }

    setRemovingDeviceId(device.id);
    try {
      const res = await fetch(`${API_BASE}/api/v1/hr/devices/${device.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Failed to remove device seat.');
        return;
      }
      const remaining = data.connectedDevices.filter((d) => d.id !== device.id);
      setData({
        ...data,
        activeSeats: remaining.length,
        connectedDevices: remaining,
      });
      showToast(`Removed "${device.deviceName}" — 1 seat freed.`);
    } catch {
      showToast('Could not reach server to remove device.');
    } finally {
      setRemovingDeviceId(null);
    }
  };

  const handleExportCSV = () => {
    if (userPlan !== 'team') {
      showToast('Export CSV Reports requires an active Team plan.');
      onUpgradeClick?.();
      return;
    }
    if (!data) return;

    const headers =
      'Date,Company Name,Active Seats,Total Seats,Team Participation,Avg Hydration (ml),Avg Breaks/Day,Total Breaks (30d)\n';
    const row = `${new Date().toISOString().split('T')[0]},"${data.companyName.replace(/"/g, '""')}",${data.activeSeats},${data.totalSeats},${data.teamWellnessScore}%,${data.monthlyHydrationAvgMl},${data.anonymizedStats.averageBreaksPerDay},${data.anonymizedStats.totalBreaksCompletedThisMonth}\n`;

    const blob = new Blob([headers + row], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `pausepulse-team-report-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('Downloaded pausepulse-team-report.csv');
  };

  const activeEapUrl = data?.eapHelplineUrl ?? eapHelplineUrl ?? '';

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
              Team &amp; Rewards Portal
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Multi-PC Seat Manager, Live Metrics &amp; Company Rewards
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          {authToken && data && (
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3 py-1.5 rounded-xl border flex items-center space-x-1.5 text-xs font-bold transition-all cursor-pointer bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/35 hover:bg-emerald-600/25"
              title="Export CSV Wellness Report"
            >
              <DownloadSimple size={14} weight="bold" />
              <span>Export CSV</span>
            </button>
          )}

          {authToken && (
            <button
              type="button"
              onClick={() => fetchHRData()}
              className="p-2 rounded-xl border border-[var(--border)] glass-pill text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-all cursor-pointer"
              title="Refresh Team Data"
              aria-label="Refresh Team Data"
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
            <IconBadge name="lock" tone="amber" size="xl" />
          </div>
          <div>
            <h2 className="text-base font-black text-[var(--text)]">Team Plan Required</h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm mx-auto">
              Connect 5 or more team PCs, sync anonymized break metrics, and manage live company rewards with a verified Team license.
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
              <IconBadge name="shield" tone="indigo" size="lg" />
            </div>
            <h2 className="text-base font-black text-[var(--text)]">
              {authMode === 'setup' ? 'Create Company Workspace' : 'Team Admin Sign-In'}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {authMode === 'setup'
                ? 'Set up your Team Admin account once to link your Team license and manage connected PCs.'
                : 'Sign in with your Team Admin account to view live team stats and manage seats & rewards.'}
            </p>
          </div>

          {!workspaceExists && (
            <div className="p-1 rounded-xl border border-[var(--border)] glass-pill grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('setup');
                  setAuthError(null);
                }}
                className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  authMode === 'setup'
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                Create Workspace
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin');
                  setAuthError(null);
                }}
                className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  authMode === 'signin'
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                Existing Admin
              </button>
            </div>
          )}

          <form onSubmit={authMode === 'setup' ? handleCreateWorkspace : handleSignIn} className="space-y-3">
            {authMode === 'setup' && (
              <>
                <div>
                  <label className="text-[11px] font-bold block mb-1 text-[var(--text)]">Company Name</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={setupCompanyName}
                    onChange={(e) => setSetupCompanyName(e.target.value)}
                    placeholder="e.g. Acme Studio"
                    className="w-full rounded-xl px-3 py-2 text-xs border border-[var(--border)] glass-pill text-[var(--text)] focus:outline-hidden focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1 text-[var(--text)]">Admin Full Name</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={setupAdminName}
                    onChange={(e) => setSetupAdminName(e.target.value)}
                    placeholder="e.g. Alex Perera"
                    className="w-full rounded-xl px-3 py-2 text-xs border border-[var(--border)] glass-pill text-[var(--text)] focus:outline-hidden focus:border-[var(--accent)]"
                  />
                </div>
              </>
            )}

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
                minLength={authMode === 'setup' ? 8 : 1}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder={authMode === 'setup' ? 'Min 8 chars with letters & numbers' : 'Enter your password'}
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
              {signingIn
                ? authMode === 'setup'
                  ? 'Creating Workspace…'
                  : 'Verifying Credentials…'
                : authMode === 'setup'
                ? 'Create Company Workspace'
                : 'Sign In to Team Portal'}
            </button>
          </form>
        </div>
      ) : loading ? (
        <div className="flex-1 flex items-center justify-center py-12">
          <div className="text-center space-y-2">
            <ArrowsClockwise size={30} weight="bold" className="text-indigo-500 animate-spin mx-auto" />
            <p className="text-xs text-[var(--text-muted)]">Loading live team analytics…</p>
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
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  Company Workspace
                </span>
                <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)]">{data.companyName}</h2>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full glass-pill border border-[var(--border)] text-[var(--text-muted)] font-bold">
                    <Crown size={12} weight="duotone" className="text-amber-500" />
                    <span>Verified Team Admin · {authUser?.email}</span>
                  </span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="text-3xl font-black font-mono text-emerald-500 dark:text-emerald-400">
                  {data.teamWellnessScore}%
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
                <IconBadge name="every-user" tone="indigo" size="xs" />
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-500/25">
                  {data.activeSeats} / {data.totalSeats} Seats
                </span>
              </div>
              <div className="text-lg font-extrabold font-mono text-[var(--text)]">
                {data.activeSeats} Connected {data.activeSeats === 1 ? 'PC' : 'PCs'}
              </div>
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                {Math.max(0, data.totalSeats - data.activeSeats)} seats available
              </div>
            </div>

            {/* Hydration Avg */}
            <div className="glass-2 p-4 rounded-2xl border border-[var(--border)] transition-colors">
              <div className="flex items-center justify-between mb-2">
                <IconBadge name="water-level" tone="cyan" size="xs" />
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-bold border border-cyan-500/25">
                  Daily Water
                </span>
              </div>
              <div className="text-lg font-extrabold font-mono text-cyan-700 dark:text-cyan-400">
                {data.monthlyHydrationAvgMl} ml/day
              </div>
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                30-Day Team Water Average
              </div>
            </div>

            {/* Breaks Completed */}
            <div className="glass-2 p-4 rounded-2xl border border-[var(--border)] transition-colors">
              <div className="flex items-center justify-between mb-2">
                <IconBadge name="trend-two" tone="emerald" size="xs" />
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-500/25">
                  30-Day Total
                </span>
              </div>
              <div className="text-lg font-extrabold font-mono text-emerald-700 dark:text-emerald-400">
                {data.anonymizedStats.totalBreaksCompletedThisMonth}
              </div>
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                Avg {data.anonymizedStats.averageBreaksPerDay} breaks/day · {data.anonymizedStats.averageFocusSessionMins}m focus
              </div>
            </div>
          </div>

          {/* Connected Team PCs / Seat Manager */}
          <div className="glass-panel p-5 rounded-3xl border border-[var(--border)] space-y-3 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <IconBadge name="computer" tone="sky" size="xs" />
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text)]">
                    Connected Team PCs ({data.activeSeats}/{data.totalSeats})
                  </h3>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    Each team member connects their PC by entering your Team License Key in Upgrade → Activate.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                <Key size={11} weight="duotone" />
                <span>Auto-Synced</span>
              </span>
            </div>

            {data.connectedDevices.length === 0 ? (
              <div className="p-5 rounded-2xl border border-dashed border-[var(--border)] text-center text-xs text-[var(--text-muted)]">
                No PCs connected yet. Share your Team License Key with team members to activate seats.
              </div>
            ) : (
              <div className="space-y-2">
                {data.connectedDevices.map((dev) => (
                  <div
                    key={dev.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-card)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <IconBadge name="laptop" tone="slate" size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[var(--text)] truncate">{dev.deviceName}</div>
                        <div className="text-[10px] text-[var(--text-muted)] font-mono">
                          ID {dev.deviceIdShort} · Last synced {new Date(dev.lastSeenAt).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={removingDeviceId === dev.id}
                      onClick={() => handleRemoveDevice(dev)}
                      className="px-2.5 py-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {removingDeviceId === dev.id ? 'Removing…' : 'Remove Seat'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Active Company Rewards Panel (Live DB CRUD) */}
          <div className="glass-panel p-5 rounded-3xl border border-[var(--border)] space-y-4 shadow-md">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center space-x-2">
                <IconBadge name="gift" tone="rose" size="xs" />
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text)]">Company Rewards</h3>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    Changes sync automatically to every connected team member&apos;s PC
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleOpenAddModal}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-bold hover:opacity-90 transition-all cursor-pointer shadow-sm"
              >
                <Plus size={14} weight="bold" />
                <span>Add Reward</span>
              </button>
            </div>

            {data.rewardsActive.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-[var(--border)] text-center text-xs text-[var(--text-muted)]">
                No company rewards configured yet. Click &quot;Add Reward&quot; above to create one.
              </div>
            ) : (
              <div className="space-y-2">
                {data.rewardsActive.map((rew) => (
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
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Support Link Configuration */}
          <div className="glass-panel p-5 rounded-3xl border border-[var(--border)] space-y-3 shadow-md">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <IconBadge name="love-and-help" tone="rose" size="xs" />
                <div>
                  <h3 className="text-xs font-bold text-[var(--text)]">Company Support Link</h3>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    Add a private wellness or HR support link synced to all connected team PCs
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
            {activeEapUrl && /^https?:\/\//i.test(activeEapUrl) && (
              <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 pt-0.5">
                <span>Active link for employees:</span>
                <a
                  href={activeEapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--accent)] hover:underline flex items-center gap-1 font-mono"
                >
                  {activeEapUrl}
                  <ArrowSquareOut size={13} weight="bold" />
                </a>
              </div>
            )}
          </div>

          {/* Privacy Guarantee Notice */}
          <div className="p-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-card)] flex items-center space-x-2.5 text-xs text-[var(--text-muted)]">
            <ShieldCheck size={18} weight="duotone" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              <strong>Privacy Guaranteed:</strong> Connected team PCs sync only anonymized daily counts (breaks, focus minutes, water).
              Personal calendar notes, mood logs, keystrokes, and screens are never uploaded.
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
                <FilledIcon name="gift" tone="rose" size={17} />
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
                  placeholder="e.g. $25 Coffee Gift Card"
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
                  min={50}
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
                  <option value="BADGE">Recognition &amp; Badge</option>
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
                  disabled={savingReward}
                  className="flex items-center space-x-1.5 px-4 py-1.5 rounded-xl text-xs bg-[var(--accent)] text-[var(--accent-contrast)] font-bold cursor-pointer hover:opacity-90 active:scale-95 shadow-sm disabled:opacity-50"
                >
                  <CheckCircle size={15} weight="duotone" />
                  <span>{savingReward ? 'Saving…' : editingReward ? 'Update Reward' : 'Save Reward'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
