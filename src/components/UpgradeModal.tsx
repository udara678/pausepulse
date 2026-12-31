import React, { useEffect, useState } from 'react';
import {
  X,
  Check,
  ShieldCheck,
  CircleNotch,
  CheckCircle,
  XCircle,
  ArrowSquareOut,
  ArrowsClockwise,
  Minus,
  Plus,
} from '@phosphor-icons/react';
import { AppTheme, CheckoutPlan, UserPlan, VerifiedEntitlement } from '../types';
import { SolarIcon } from './ui/IconBadge';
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

const MIN_TEAM_SEATS = 5;
const MAX_TEAM_SEATS = 500;
const TEAM_MONTHLY_PER_SEAT = 3;
const TEAM_YEARLY_PER_SEAT = 30;

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  isOpen,
  theme,
  currentPlan,
  entitlement,
  targetFeature,
  onClose,
  onEntitlementUpdated,
}) => {
  const [billingCycle, setBillingCycle] = useState<'yearly' | 'monthly'>('yearly');
  const [teamSeats, setTeamSeats] = useState<number>(MIN_TEAM_SEATS);
  const [licenseKeyInput, setLicenseKeyInput] = useState('');
  const [activating, setActivating] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState<CheckoutPlan | null>(null);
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
  const isYearly = billingCycle === 'yearly';

  const proPlanId: CheckoutPlan = isYearly ? 'pro_yearly' : 'pro_monthly';
  const teamPlanId: CheckoutPlan = isYearly ? 'team_yearly' : 'team_monthly';
  const teamUnitPrice = isYearly ? TEAM_YEARLY_PER_SEAT : TEAM_MONTHLY_PER_SEAT;
  const teamTotalPrice = teamSeats * teamUnitPrice;

  const adjustSeats = (delta: number) => {
    setTeamSeats((prev) => Math.max(MIN_TEAM_SEATS, Math.min(MAX_TEAM_SEATS, prev + delta)));
  };

  const handleCheckout = async (plan: CheckoutPlan, seats?: number) => {
    setCheckoutLoading(plan);
    setFeedback(null);
    const result = await startCheckout(plan, seats, 'USD');
    setCheckoutLoading(null);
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
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl p-6 sm:p-7 shadow-2xl border border-[var(--border)] glass-modal text-[var(--text)] space-y-5 relative animate-in zoom-in-95 tabular-nums">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close upgrade dialog"
          className="absolute top-5 right-5 p-1.5 rounded-xl border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
        >
          <X size={16} weight="bold" />
        </button>

        {/* Header — Strict 60-30-10: Neutral Surface + Single Orb Accent */}
        <div className="text-center space-y-2.5 pt-0.5">
          <div className="flex justify-center">
            <span className="w-11 h-11 rounded-2xl bg-[var(--accent)]/12 border border-[var(--accent)]/30 text-[var(--accent)] inline-flex items-center justify-center shadow-xs">
              <SolarIcon name="crown-three" tone="accent" variant="duotone" size={22} />
            </span>
          </div>
          <h2
            id="upgrade-modal-title"
            className="text-lg sm:text-xl font-black tracking-tight flex items-center justify-center gap-2.5 flex-wrap text-[var(--text)]"
          >
            <span>Upgrade PausePulse</span>
            <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]">
              Verified License
            </span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
            {targetFeature
              ? `"${targetFeature}" requires a verified Pro or Team license.`
              : 'Choose a personal Pro plan or a per-seat Team workspace synced across all team PCs.'}
          </p>

          {/* Monthly / Yearly Toggle — Unified Single Accent */}
          <div className="flex items-center justify-center pt-1">
            <div className="inline-flex items-center p-1 rounded-xl border border-[var(--border)] bg-[var(--surface-card)] gap-1">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  !isYearly
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  isYearly
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <span>Yearly</span>
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                    isYearly
                      ? 'bg-white/20 text-[var(--accent-contrast)]'
                      : 'bg-[var(--accent)]/15 text-[var(--accent)]'
                  }`}
                >
                  Save 35%
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* 2 Plan Cards: Pro Personal (Featured 10% Accent) vs Team Plan (Refined 30% Surface) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          {/* Pro Personal — Featured */}
          <div
            className={`p-5 rounded-2xl border relative flex flex-col justify-between transition-all ${
              currentPlan === 'pro'
                ? 'border-[var(--accent)] bg-[var(--accent)]/12'
                : 'border-[var(--accent)]/45 bg-[var(--accent)]/[0.06] shadow-sm'
            }`}
          >
            {isYearly && (
              <div className="absolute -top-2.5 right-4 bg-[var(--accent)] text-[var(--accent-contrast)] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider shadow-xs">
                Best Value · Save 35%
              </div>
            )}

            <div className="space-y-3.5">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  Personal · Up to 3 devices
                </span>
                <div className="text-base font-black text-[var(--text)] mt-0.5">
                  {isYearly ? 'Pro Yearly' : 'Pro Monthly'}
                </div>
                <div className="flex items-baseline gap-1.5 mt-1.5">
                  <span className="text-3xl font-black text-[var(--text)] font-mono tracking-tight">
                    {isYearly ? '$3.25' : '$4.99'}
                  </span>
                  <span className="text-xs font-medium text-[var(--text-muted)]">/mo</span>
                  {isYearly && (
                    <span className="text-xs line-through text-[var(--text-muted)] opacity-55 font-mono">$4.99</span>
                  )}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-1">
                  {isYearly ? 'Billed yearly at $39/yr' : 'Billed monthly · Cancel anytime'}
                </div>
              </div>

              <ul className="text-xs space-y-2 text-[var(--text)]/90 pt-1">
                <li className="flex items-center gap-2">
                  <Check size={14} weight="bold" className="text-[var(--accent)] shrink-0" />
                  <span>All 9 Mood Check-ins</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check size={14} weight="bold" className="text-[var(--accent)] shrink-0" />
                  <span>7-Day Progress Charts</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check size={14} weight="bold" className="text-[var(--accent)] shrink-0" />
                  <span>All 4 Reward Levels</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check size={14} weight="bold" className="text-[var(--accent)] shrink-0" />
                  <span>Bubble Pop Relax Game</span>
                </li>
              </ul>
            </div>

            <div className="pt-5">
              <button
                type="button"
                disabled={currentPlan === 'pro' || checkoutLoading !== null}
                onClick={() => handleCheckout(proPlanId)}
                className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  currentPlan === 'pro'
                    ? 'bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/40 cursor-default'
                    : 'bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] shadow-md active:scale-95 cursor-pointer disabled:opacity-60'
                }`}
              >
                {checkoutLoading === proPlanId ? (
                  <>
                    <CircleNotch size={14} weight="bold" className="animate-spin" />
                    <span>Opening Checkout…</span>
                  </>
                ) : currentPlan === 'pro' ? (
                  <span>Active Plan</span>
                ) : (
                  <>
                    <span>{isYearly ? 'Buy Pro ($39/yr)' : 'Buy Pro ($4.99/mo)'}</span>
                    <ArrowSquareOut size={13} weight="bold" />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Team Per-Seat Plan — Quiet Luxury Neutral Surface */}
          <div
            className={`p-5 rounded-2xl border relative flex flex-col justify-between transition-all ${
              currentPlan === 'team'
                ? 'border-[var(--accent)] bg-[var(--accent)]/12'
                : 'bg-[var(--surface-card)] border-[var(--border)] hover:border-[var(--accent)]/35'
            }`}
          >
            <div className="absolute -top-2.5 right-4 bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider shadow-xs">
              Teams · Min 5 Seats
            </div>

            <div className="space-y-3.5">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Companies &amp; Remote Teams
                </span>
                <div className="text-base font-black text-[var(--text)] mt-0.5">Team Plan</div>
                <div className="flex items-baseline gap-1.5 mt-1.5">
                  <span className="text-3xl font-black text-[var(--text)] font-mono tracking-tight">
                    {isYearly ? '$2.50' : '$3'}
                  </span>
                  <span className="text-xs font-medium text-[var(--text-muted)]">/seat/mo</span>
                  {isYearly && (
                    <span className="text-xs line-through text-[var(--text-muted)] opacity-55 font-mono">$3</span>
                  )}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-1">
                  {isYearly ? 'Billed yearly at $30/seat/yr · Save 17%' : 'Billed monthly · Cancel anytime'}
                </div>
              </div>

              {/* Seat Selector (Min 5) — Monochrome Chrome */}
              <div className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/65 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[var(--text-muted)]">
                  <SolarIcon name="every-user" tone="current" variant="linear" size={16} />
                  <span className="text-[11px] font-bold text-[var(--text)]">PCs / Seats</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Decrease seats"
                    disabled={teamSeats <= MIN_TEAM_SEATS}
                    onClick={() => adjustSeats(-1)}
                    className="w-6 h-6 rounded-lg border border-[var(--border)] bg-[var(--surface-card)] flex items-center justify-center text-[var(--text)] hover:border-[var(--accent)]/45 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <Minus size={11} weight="bold" />
                  </button>
                  <input
                    type="number"
                    aria-label="Number of team seats"
                    min={MIN_TEAM_SEATS}
                    max={MAX_TEAM_SEATS}
                    value={teamSeats}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!Number.isNaN(val)) {
                        setTeamSeats(Math.max(MIN_TEAM_SEATS, Math.min(MAX_TEAM_SEATS, val)));
                      }
                    }}
                    className="w-12 text-center text-xs font-mono font-black rounded-lg py-0.5 bg-[var(--surface-card)] border border-[var(--border)] text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    aria-label="Increase seats"
                    disabled={teamSeats >= MAX_TEAM_SEATS}
                    onClick={() => adjustSeats(1)}
                    className="w-6 h-6 rounded-lg border border-[var(--border)] bg-[var(--surface-card)] flex items-center justify-center text-[var(--text)] hover:border-[var(--accent)]/45 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <Plus size={11} weight="bold" />
                  </button>
                </div>
              </div>

              <ul className="text-xs space-y-2 text-[var(--text)]/90">
                <li className="flex items-center gap-2">
                  <Check size={14} weight="bold" className="text-[var(--accent)] shrink-0" />
                  <span className="font-semibold text-[var(--text)]">Everything in Pro</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check size={14} weight="bold" className="text-[var(--text-muted)] shrink-0" />
                  <span>Multi-PC Sync &amp; Seat Manager</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check size={14} weight="bold" className="text-[var(--text-muted)] shrink-0" />
                  <span>Live Team Rewards &amp; HR Portal</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check size={14} weight="bold" className="text-[var(--text-muted)] shrink-0" />
                  <span>Anonymized CSV Reports</span>
                </li>
              </ul>
            </div>

            <div className="pt-5 space-y-1.5">
              <button
                type="button"
                disabled={currentPlan === 'team' || checkoutLoading !== null}
                onClick={() => handleCheckout(teamPlanId, teamSeats)}
                className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  currentPlan === 'team'
                    ? 'bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/40 cursor-default'
                    : isDark
                    ? 'bg-slate-100 hover:bg-white text-slate-950 shadow-sm active:scale-95 cursor-pointer disabled:opacity-60'
                    : 'bg-slate-900 hover:bg-slate-800 text-white shadow-sm active:scale-95 cursor-pointer disabled:opacity-60'
                }`}
              >
                {checkoutLoading === teamPlanId ? (
                  <>
                    <CircleNotch size={14} weight="bold" className="animate-spin" />
                    <span>Opening Checkout…</span>
                  </>
                ) : currentPlan === 'team' ? (
                  <span>Active Plan</span>
                ) : (
                  <>
                    <span>
                      Buy {teamSeats} Seats (${teamTotalPrice.toLocaleString()}/{isYearly ? 'yr' : 'mo'})
                    </span>
                    <ArrowSquareOut size={13} weight="bold" />
                  </>
                )}
              </button>
              {currentPlan !== 'team' && (
                <div className="text-[10px] text-center text-[var(--text-muted)] font-mono">
                  {teamSeats} PCs × ${teamUnitPrice}/{isYearly ? 'yr' : 'mo'} = ${teamTotalPrice.toLocaleString()}/{isYearly ? 'yr' : 'mo'}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* License Activation / Active License Management */}
        <div className="p-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-card)] space-y-2.5 text-xs">
          {isPaidActive ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck size={18} weight="duotone" className="text-[var(--accent)] shrink-0" />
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
                        ? ` · ${entitlement.activeDevices}/${entitlement.maxDevices} ${currentPlan === 'team' ? 'seats' : 'devices'}`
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
            <form onSubmit={handleActivate} className="space-y-2.5">
              <div className="flex items-center gap-2 text-[var(--text-muted)]">
                <SolarIcon name="key" tone="accent" variant="duotone" size={16} />
                <span className="font-bold text-[var(--text)]">Already purchased or have a Team Key? Activate here</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={licenseKeyInput}
                  onChange={(e) => setLicenseKeyInput(e.target.value.toUpperCase())}
                  placeholder="PP-XXXXXXXXXXXXXXXX"
                  className="flex-1 px-3.5 py-2 rounded-xl text-xs font-mono border border-[var(--border)] bg-[var(--surface-2)]/70 text-[var(--text)] placeholder-[var(--text-muted)]/60 focus:outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="submit"
                  disabled={activating || !licenseKeyInput.trim()}
                  className="px-4 py-2 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0 transition-opacity"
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
                  : 'text-[var(--accent)]'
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
        <div className="text-center text-[10px] text-[var(--text-muted)] space-y-1 pt-0.5">
          <p>
            Checkout powered by <strong>{LEGAL_INFO.paymentProvider}</strong> · Automatically billed in your local currency (EUR, GBP, USD &amp; 25+ currencies) · {LEGAL_INFO.refundWindowDays}-day refund policy.
          </p>
          <p className="flex items-center justify-center gap-2 flex-wrap">
            <span>By purchasing or activating, you agree to our</span>
            <button
              type="button"
              onClick={() => setLegalDocOpen('terms')}
              className="underline text-[var(--text)] hover:text-[var(--accent)] transition-colors cursor-pointer"
            >
              Terms of Service
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => setLegalDocOpen('privacy')}
              className="underline text-[var(--text)] hover:text-[var(--accent)] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => setLegalDocOpen('refund')}
              className="underline text-[var(--text)] hover:text-[var(--accent)] transition-colors cursor-pointer"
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
