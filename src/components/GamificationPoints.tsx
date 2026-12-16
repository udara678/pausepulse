import React from 'react';
import { Trophy, Coffee, Timer, Coins } from '@phosphor-icons/react';
import { AppTheme, UserPlan, PLAN_LIMITS } from '../types';
import { IconBadge } from './ui/IconBadge';

interface GamificationPointsProps {
  points: number;
  breaksCompleted: number;
  activeMinutes: number;
  theme: AppTheme;
  userPlan?: UserPlan;
}

export const GamificationPoints: React.FC<GamificationPointsProps> = ({
  points,
  breaksCompleted,
  activeMinutes,
  theme,
  userPlan = 'pro',
}) => {
  const isDark = theme === 'dark';

  // Unified Level Scale (500 / 1500 / 3000 thresholds matching App.tsx)
  const getLevel = (pts: number) => {
    if (pts < 500) return { name: 'Starter', level: 1, color: isDark ? 'text-slate-300' : 'text-slate-700' };
    if (pts < 1500) return { name: 'Regular', level: 2, color: isDark ? 'text-cyan-400' : 'text-cyan-700' };
    if (!PLAN_LIMITS[userPlan].allTiers) {
      return { name: 'Regular (Trial Max)', level: 2, color: isDark ? 'text-cyan-400' : 'text-cyan-700' };
    }
    if (pts < 3000) return { name: 'Pro Master', level: 3, color: isDark ? 'text-emerald-400' : 'text-emerald-700' };
    return { name: 'Champion', level: 4, color: isDark ? 'text-amber-400' : 'text-amber-700' };
  };

  const levelInfo = getLevel(points);

  return (
    <div className="glass-panel border border-[var(--border)] rounded-3xl p-5 shadow-md transition-all duration-300">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <div className="flex items-center space-x-2.5">
          <IconBadge icon={Trophy} tone="amber" size="sm" />
          <h2 className="text-xs font-bold text-[var(--text)]">Your Level & Points</h2>
        </div>
        <span
          className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full border border-[var(--border)] glass-pill ${levelInfo.color}`}
        >
          Lvl {levelInfo.level}: {levelInfo.name}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2.5 text-center">
        <div className="p-3 rounded-2xl border border-[var(--border)] glass-pill flex flex-col items-center gap-1">
          <IconBadge icon={Coffee} tone="emerald" size="xs" />
          <div className="text-sm font-bold text-[var(--text)] tabular-nums mt-0.5">{breaksCompleted}</div>
          <div className="text-[10px] text-[var(--text-muted)]">Breaks Today</div>
        </div>

        <div className="p-3 rounded-2xl border border-[var(--border)] glass-pill flex flex-col items-center gap-1">
          <IconBadge icon={Timer} tone="indigo" size="xs" />
          <div className="text-sm font-bold text-[var(--text)] tabular-nums mt-0.5">{activeMinutes}m</div>
          <div className="text-[10px] text-[var(--text-muted)]">Focus Today</div>
        </div>

        <div className="p-3 rounded-2xl border border-[var(--border)] glass-pill flex flex-col items-center gap-1">
          <IconBadge icon={Coins} tone="amber" size="xs" />
          <div className="text-sm font-bold text-[var(--text)] tabular-nums mt-0.5">{points.toLocaleString()}</div>
          <div className="text-[10px] text-[var(--text-muted)]">Total Points</div>
        </div>
      </div>
    </div>
  );
};
