import React, { useEffect, useState } from 'react';
import {
  X,
  Check,
  Crown,
  Key,
  ShieldCheck,
  CircleNotch,
  CheckCircle,
  XCircle,
  ArrowSquareOut,
  ArrowsClockwise,
} from '@phosphor-icons/react';
import { AppTheme, UserPlan, VerifiedEntitlement } from '../types';
import { IconBadge } from './ui/IconBadge';
import { LegalModal } from './LegalModal';
import { LEGAL_INFO, LegalDocId } from '../config/legal';
import {
  activateLicense,
  deactivateLicense,
  refreshEntitlement,
  startCheckout,
} from '../utils/entitlementClient';

interface UpgradeModalProps {
  isOpen: boolean;
  theme: AppTheme;
  currentPlan: UserPlan;
  entitlement: VerifiedEntitlement | null;
  targetFeature?: string;
  onClose: () => void;
  onEntitlementUpdated: (entitlement: VerifiedEntitlement) => void;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  isOpen,
  theme,
  currentPlan,
  entitlement,
  targetFeature,
  onClose,
  onEntitlementUpdated,
}) => {
  const [licenseKeyInput, setLicenseKeyInput] = useState('');
  const [activating, setActivating] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<'monthly' | 'team' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [legalDocOpen, setLegalDocOpen] = useState<LegalDocId | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isDark = theme === 'dark';
  const isPaidActive = entitlement?.status === 'active' && currentPlan !== 'trial';

  const handleCheckout = async (plan: 'monthly' | 'team') => {
    setCheckoutPlan(plan);
    setFeedback(null);
    const result = await startCheckout(plan);
    setCheckoutPlan(null);
    if (result.ok) {
      setFeedback({
        type: 'info',
        message: 'Checkout opened in your browser. After payment, paste the license key emailed to you below.',
      });
    } else {
      setFeedback({
        type: 'error',
        message: result.error || 'Could not start checkout.',
      });
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = licenseKeyInput.trim().toUpperCase();
    if (!trimmed) {
      setFeedback({ type: 'error', message: 'Please enter your license key.' });
      return;
    }

    setActivating(true);
    setFeedback(null);
    const result = await activateLicense(trimmed);
    setActivating(false);

    if (result.status === 'active' && result.plan !== 'trial') {
      onEntitlementUpdated(result);
      setLicenseKeyInput('');
      setFeedback({
        type: 'success',
        message: `License verified! Unlocked ${result.plan === 'team' ? 'Team' : 'Pro'} plan.`,
      });
    } else {
      setFeedback({
        type: 'error',
        message: result.error || 'Invalid or expired license key.',
      });
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setFeedback(null);
    const result = await refreshEntitlement();
    setRefreshing(false);
    onEntitlementUpdated(result);
    if (result.status === 'active') {
      setFeedback({ type: 'success', message: 'License status verified with server.' });
    } else {
      setFeedback({
        type: 'error',
        message: result.error || 'License is no longer active.',
      });
    }
  };

  const handleDeactivate = async () => {
    if (!window.confirm('Deactivate this device from your license key? You can reactivate later.')) return;
    setDeactivating(true);
    setFeedback(null);
    const result = await deactivateLicense();
    setDeactivating(false);
    onEntitlementUpdated(result);
    setFeedback({ type: 'info', message: 'Device deactivated. Returned to Free Trial.' });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl p-6 shadow-2xl border border-[var(--border)] glass-modal text-[var(--text)] space-y-5 relative animate-in zoom-in-95">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close upgrade dialog"
          className="absolute top-5 right-5 p-1.5 rounded-xl border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
        >
          <X size={16} weight="bold" />
        </button>

        {/* Header */}
        <div className="text-center space-y-1.5 pt-1">
          <div className="flex justify-center mb-2">
            <IconBadge icon={Crown} tone="amber" size="lg" />
          </div>
          <h2 id="upgrade-modal-title" className="text-lg font-black tracking-tight flex items-center justify-center gap-2 text-[var(--text)]">
            <span>Upgrade PausePulse</span>
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
              Verified License
            </span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
            {targetFeature
              ? `"${targetFeature}" requires a verified Pro or Team license.`
              : 'Unlock all mood check-ins, 7-day progress charts, bubble game, and team tools.'}
          </p>
        </div>

        {/* 2 Plan Cards (Real Stripe Checkout) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
          {/* Pro Monthly */}
          <div
            className={`p-4 rounded-2xl border relative flex flex-col justify-between transition-all ${
              currentPlan === 'pro'
                ? 'border-indigo-500 bg-indigo-500/10'
                : isDark
                ? 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                : 'bg-slate-50 border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="space-y-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Personal</span>
                <div className="text-base font-extrabold text-[var(--text)]">Pro Monthly</div>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono">$4.99</span>
                  <span className="text-xs text-[var(--text-muted)]">/month</span>
                </div>
              </div>

              <ul className={`text-xs space-y-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                <li className="flex items-center gap-1.5">
                  <Check size={14} weight="bold" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>All 9 Mood Check-ins</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check size={14} weight="bold" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>7-Day Progress Charts</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check size={14} weight="bold" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>All 4 Reward Levels</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check size={14} weight="bold" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Bubble Pop Relax Game</span>
                </li>
              </ul>
            </div>

            <div className="pt-4">
              <button
                type="button"
                disabled={currentPlan === 'pro' || checkoutPlan !== null}
                onClick={() => handleCheckout('monthly')}
                className={`w-full py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  currentPlan === 'pro'
                    ? 'bg-indigo-600/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/40 cursor-default'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-500/25 active:scale-95 cursor-pointer disabled:opacity-60'
                }`}
              >
                {checkoutPlan === 'monthly' ? (
                  <>
                    <CircleNotch size={14} weight="bold" className="animate-spin" />
                    <span>Opening Checkout…</span>
                  </>
                ) : currentPlan === 'pro' ? (
                  <span>Active Plan</span>
                ) : (
                  <>
                    <span>Buy Pro ($4.99/mo)</span>
                    <ArrowSquareOut size={13} weight="bold" />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Pro Yearly / Team (Best Value) */}
          <div
            className={`p-4 rounded-2xl border relative flex flex-col justify-between transition-all ${
              currentPlan === 'team'
                ? 'border-amber-500 bg-amber-500/10'
                : isDark
                ? 'bg-gradient-to-b from-indigo-950/40 to-slate-950 border-indigo-500/40'
                : 'bg-gradient-to-b from-indigo-50 to-white border-indigo-300 shadow-sm'
            }`}
          >
            <div className="absolute -top-2.5 right-3 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow-sm">
              Best Value • Save 35%
            </div>

            <div className="space-y-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Teams & Workplaces</span>
                <div className="text-base font-extrabold text-[var(--text)]">Pro Yearly & Team</div>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">$39</span>
                  <span className="text-xs text-[var(--text-muted)]">/year</span>
                </div>
              </div>

              <ul className={`text-xs space-y-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                <li className="flex items-center gap-1.5">
                  <Check size={14} weight="bold" className="text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="font-semibold text-[var(--text)]">Everything in Pro Monthly</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check size={14} weight="bold" className="text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Team Portal & Member Seats</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check size={14} weight="bold" className="text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Team Activity Summary</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check size={14} weight="bold" className="text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Download CSV Reports</span>
                </li>
              </ul>
            </div>

            <div className="pt-4">
              <button
                type="button"
                disabled={currentPlan === 'team' || checkoutPlan !== null}
                onClick={() => handleCheckout('team')}
                className={`w-full py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  currentPlan === 'team'
                    ? 'bg-amber-600/15 text-amber-800 dark:text-amber-300 border border-amber-500/40 cursor-default'
                    : 'bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white shadow-md shadow-indigo-500/25 active:scale-95 cursor-pointer disabled:opacity-60'
                }`}
              >
                {checkoutPlan === 'team' ? (
                  <>
                    <CircleNotch size={14} weight="bold" className="animate-spin" />
                    <span>Opening Checkout…</span>
                  </>
                ) : currentPlan === 'team' ? (
                  <span>Active Plan</span>
                ) : (
                  <>
                    <span>Buy Team ($39/yr)</span>
                    <ArrowSquareOut size={13} weight="bold" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* License Activation / Active License Management */}
        <div
          className={`p-3.5 rounded-2xl border space-y-2.5 text-xs ${
            isDark ? 'bg-slate-950/80 border-slate-800 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
          }`}
        >
          {isPaidActive ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck size={18} weight="duotone" className="text-emerald-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--text)] truncate">
                      Verified {currentPlan === 'team' ? 'Team' : 'Pro'} License
                      {entitlement?.offlineGrace ? ' (Offline Grace)' : ''}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] truncate">
                      {entitlement?.email ? `${entitlement.email}` : 'Active subscription'}
                      {entitlement?.expiresAt
                        ? ` · Renews/expires ${new Date(entitlement.expiresAt).toLocaleDateString()}`
                        : ''}
                      {typeof entitlement?.activeDevices === 'number' && typeof entitlement?.maxDevices === 'number'
                        ? ` · ${entitlement.activeDevices}/${entitlement.maxDevices} devices`
                        : ''}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border)] glass-pill text-[11px] font-bold text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <ArrowsClockwise size={13} weight="bold" className={refreshing ? 'animate-spin' : ''} />
                  <span>Verify Now</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeactivate}
                  disabled={deactivating}
                  className="px-3 py-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {deactivating ? 'Deactivating…' : 'Deactivate Device'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleActivate} className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Key size={15} weight="duotone" className="text-[var(--accent)] shrink-0" />
                <span className="font-bold text-[var(--text)]">Already purchased? Activate License Key</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={licenseKeyInput}
                  onChange={(e) => setLicenseKeyInput(e.target.value.toUpperCase())}
                  placeholder="PP-XXXXXXXXXXXXXXXX"
                  className={`flex-1 px-3 py-2 rounded-xl text-xs font-mono border focus:outline-none focus:border-[var(--accent)] ${
                    isDark
                      ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
                      : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                  }`}
                />
                <button
                  type="submit"
                  disabled={activating || !licenseKeyInput.trim()}
                  className="px-4 py-2 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {activating ? (
                    <CircleNotch size={14} weight="bold" className="animate-spin" />
                  ) : (
                    <ShieldCheck size={14} weight="duotone" />
                  )}
                  <span>{activating ? 'Verifying…' : 'Activate'}</span>
                </button>
              </div>
            </form>
          )}

          {feedback && (
            <div
              className={`flex items-start gap-1.5 text-[11px] font-semibold pt-1 ${
                feedback.type === 'success'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : feedback.type === 'error'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-indigo-600 dark:text-indigo-400'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle size={15} weight="duotone" className="shrink-0 mt-0.5" />
              ) : feedback.type === 'error' ? (
                <XCircle size={15} weight="duotone" className="shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck size={15} weight="duotone" className="shrink-0 mt-0.5" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}
        </div>

        {/* Legal & Paddle Merchant of Record Footer */}
        <div className="text-center text-[10px] text-[var(--text-muted)] space-y-1 pt-1">
          <p>
            Orders are processed by <strong>{LEGAL_INFO.paymentProvider}</strong> ({LEGAL_INFO.refundWindowDays}-day refund policy).
          </p>
          <p className="flex items-center justify-center gap-2 flex-wrap">
            <span>By purchasing or activating, you agree to our</span>
            <button
              type="button"
              onClick={() => setLegalDocOpen('terms')}
              className="underline text-[var(--accent)] hover:opacity-80 cursor-pointer"
            >
              Terms of Service
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => setLegalDocOpen('privacy')}
              className="underline text-[var(--accent)] hover:opacity-80 cursor-pointer"
            >
              Privacy Policy
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => setLegalDocOpen('refund')}
              className="underline text-[var(--accent)] hover:opacity-80 cursor-pointer"
            >
              Refund Policy
            </button>
          </p>
        </div>
      </div>

      <LegalModal
        isOpen={legalDocOpen !== null}
        initialDoc={legalDocOpen || 'terms'}
        onClose={() => setLegalDocOpen(null)}
      />
    </div>
  );
};
