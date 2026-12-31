import React from 'react';
import { AppTheme, UserPlan, PLAN_LIMITS } from '../types';
import { IconBadge, SolarIcon, FilledIconName, IconTone } from './ui/IconBadge';

interface GamificationPointsProps {
  points: number;
  breaksCompleted: number;
  activeMinutes: number;
  theme: AppTheme;
  userPlan?: UserPlan;
  embedded?: boolean;
}

export const GamificationPoints: React.FC<GamificationPointsProps> = ({
  points,
  breaksCompleted,
  activeMinutes,
  theme,
  userPlan = 'pro',
  embedded = false,
}) => {
  const isDark = theme === 'dark';
  const hasAllTiers = PLAN_LIMITS[userPlan].allTiers;

  // Unified Level Scale (500 / 1500 / 3000 thresholds matching App.tsx)
  const getLevel = (pts: number) => {
    if (pts < 500) {
      return { name: 'Starter', level: 1, nextAt: 500, nextName: 'Regular', color: isDark ? 'text-slate-300' : 'text-slate-700' };
    }
    if (pts < 1500) {
      return { name: 'Regular', level: 2, nextAt: 1500, nextName: 'Pro Master', color: isDark ? 'text-cyan-400' : 'text-cyan-700' };
    }
    if (!hasAllTiers) {
      return { name: 'Regular (Trial Max)', level: 2, nextAt: 1500, nextName: 'Pro Master (Pro)', color: isDark ? 'text-cyan-400' : 'text-cyan-700' };
    }
    if (pts < 3000) {
      return { name: 'Pro Master', level: 3, nextAt: 3000, nextName: 'Champion', color: isDark ? 'text-emerald-400' : 'text-emerald-700' };
    }
    return { name: 'Champion', level: 4, nextAt: 3000, nextName: 'Max Tier', color: isDark ? 'text-amber-400' : 'text-amber-700' };
  };

  const levelInfo = getLevel(points);
  const progressPct =
    levelInfo.level >= 4
      ? 100
      : Math.min(100, Math.round((points / Math.max(1, levelInfo.nextAt)) * 100));

  const tiers: {
    level: number;
    name: string;
    minPts: number;
    icon: FilledIconName;
    tone: IconTone;
    proOnly?: boolean;
  }[] = [
    { level: 1, name: 'Starter', minPts: 0, icon: 'star', tone: 'slate' },
    { level: 2, name: 'Regular', minPts: 500, icon: 'gold-medal', tone: 'cyan' },
    { level: 3, name: 'Pro Master', minPts: 1500, icon: 'five-star-badge', tone: 'emerald', proOnly: true },
    { level: 4, name: 'Champion', minPts: 3000, icon: 'crown-three', tone: 'amber', proOnly: true },
  ];

  const innerContent = (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
        <div className="flex items-center gap-3">
          <IconBadge name="trophy" tone="amber" size="md" />
          <div>
            <h2 className="text-base font-black text-[var(--text)]">Your Level &amp; Points</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Earn wellness points every time you focus, drink water, or finish a break reset
            </p>
          </div>
        </div>
        <span
          className={`text-xs font-extrabold px-3 py-1 rounded-full border border-[var(--border)] glass-pill ${levelInfo.color}`}
        >
          Lvl {levelInfo.level}: {levelInfo.name}
        </span>
      </div>

      {/* 3 Wide Stat Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-card)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <IconBadge name="hourglass-full" tone="emerald" size="sm" />
            <div>
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">Breaks Today</div>
              <div className="text-xl font-black text-[var(--text)] tabular-nums">{breaksCompleted}</div>
            </div>
          </div>
          <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">+50 pts/break</span>
        </div>

        <div className="p-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-card)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <IconBadge name="stopwatch" tone="indigo" size="sm" />
            <div>
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">Focus Today</div>
              <div className="text-xl font-black text-[var(--text)] tabular-nums">{activeMinutes}m</div>
            </div>
          </div>
          <span className="text-[10px] font-mono font-bold text-indigo-600 dark:text-indigo-400">+100 pts/session</span>
        </div>

        <div className="p-4 rounded-2xl border border-[var(--accent)]/35 bg-[var(--accent)]/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <IconBadge name="five-star-badge" tone="amber" size="sm" />
            <div>
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">Total Points</div>
              <div className="text-xl font-black text-[var(--text)] tabular-nums">{points.toLocaleString()}</div>
            </div>
          </div>
          <span className="text-[10px] font-mono font-bold text-[var(--accent)]">Lifetime</span>
        </div>
      </div>

      {/* Next Level Progress Bar */}
      <div className="p-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-card)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[var(--text)]">
            {levelInfo.level >= 4
              ? 'Top Wellness Tier Reached!'
              : `Progress toward ${levelInfo.nextName}`}
          </span>
          <span className="font-mono font-bold text-[var(--accent)]">
            {levelInfo.level >= 4
              ? `${points.toLocaleString()} pts`
              : `${points.toLocaleString()} / ${levelInfo.nextAt.toLocaleString()} pts (${progressPct}%)`}
          </span>
        </div>
        <div className="w-full h-2.5 rounded-full overflow-hidden bg-[var(--track-bg)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* 4-Tier Wellness Roadmap */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {tiers.map((tier) => {
          const lockedByPlan = Boolean(tier.proOnly && !hasAllTiers);
          const unlocked = points >= tier.minPts && !lockedByPlan;
          const isCurrent = levelInfo.level === tier.level;
          return (
            <div
              key={tier.level}
              className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-2 ${
                isCurrent
                  ? 'bg-[var(--accent)]/12 border-[var(--accent)]/45 shadow-sm'
                  : unlocked
                  ? 'bg-emerald-500/8 border-emerald-500/30'
                  : 'bg-[var(--surface-card)] border-[var(--border)] opacity-75'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <IconBadge name={tier.icon} tone={tier.tone} size="xs" />
                {unlocked ? (
                  <SolarIcon name="check-one" tone="emerald" variant="duotone" size={15} />
                ) : lockedByPlan ? (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    PRO
                  </span>
                ) : (
                  <span className="text-[10px] font-mono text-[var(--text-muted)]">Lvl {tier.level}</span>
                )}
              </div>
              <div>
                <div className="text-xs font-extrabold text-[var(--text)]">{tier.name}</div>
                <div className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5">
                  {tier.minPts === 0 ? 'Starting tier' : `${tier.minPts.toLocaleString()}+ pts`}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  if (embedded) return innerContent;

  return (
    <div className="glass-panel border border-[var(--border)] rounded-3xl p-5 shadow-md transition-all duration-300">
      {innerContent}
    </div>
  );
};
