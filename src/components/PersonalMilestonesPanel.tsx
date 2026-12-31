import React, { useState } from 'react';
import { CheckCircle, Plus, Trash, X, ArrowUpRight } from '@phosphor-icons/react';
import { AppTheme, UserPlan, UserStats, PLAN_LIMITS } from '../types';
import { IconBadge, FilledIcon, SolarIcon, FilledIconName, IconTone, getRewardVisual } from './ui/IconBadge';
import { GamificationPoints } from './GamificationPoints';

interface PersonalTreatGoal {
  id: string;
  title: string;
  pointsRequired: number;
  icon: FilledIconName;
  tone: IconTone;
}

interface ClaimedPersonalTreat {
  id: string;
  title: string;
  pointsSpent: number;
  claimedAt: string;
}

export interface CompanyRewardItem {
  id: string;
  title: string;
  pointsRequired: number;
  type: string;
}

export interface RedeemedCompanyReward {
  id: string;
  rewardId: string;
  title: string;
  pointsSpent: number;
  code: string;
  redeemedAt: string;
}

interface PersonalMilestonesPanelProps {
  stats: UserStats;
  theme: AppTheme;
  userPlan: UserPlan;
  showSelfRewards: boolean;
  companyRewards?: CompanyRewardItem[];
  redeemedRewards?: RedeemedCompanyReward[];
  onRedeemCompanyReward?: (reward: { id: string; title: string; pointsRequired: number }) => void;
  onSpendPoints?: (points: number, title: string) => void;
  onOpenUpgrade?: (feature: string) => void;
}

type MilestonesTopicId = 'milestones' | 'rewards' | 'level';

const PERSONAL_TREATS_KEY = 'pausepulse_personal_treats_v1';
const PERSONAL_TREATS_HISTORY_KEY = 'pausepulse_personal_treats_history_v1';

const DEFAULT_PERSONAL_TREATS: PersonalTreatGoal[] = [
  {
    id: 'treat_drink',
    title: 'Treat myself to a favorite coffee or tea',
    pointsRequired: 500,
    icon: 'coffee-machine',
    tone: 'amber',
  },
  {
    id: 'treat_relax',
    title: 'Enjoy an extra 30-min relaxing break',
    pointsRequired: 1000,
    icon: 'sofa-two',
    tone: 'emerald',
  },
  {
    id: 'treat_fun',
    title: 'Movie, book, or gaming night',
    pointsRequired: 2000,
    icon: 'soap-bubble',
    tone: 'violet',
  },
];

function pickTreatVisual(title: string): { icon: FilledIconName; tone: IconTone } {
  const lower = title.toLowerCase();
  if (lower.includes('coffee') || lower.includes('tea') || lower.includes('drink') || lower.includes('lunch') || lower.includes('food')) {
    return { icon: 'coffee-machine', tone: 'amber' };
  }
  if (lower.includes('walk') || lower.includes('gym') || lower.includes('run') || lower.includes('workout')) {
    return { icon: 'sport', tone: 'rose' };
  }
  if (lower.includes('rest') || lower.includes('break') || lower.includes('nap') || lower.includes('day off')) {
    return { icon: 'beach-umbrella', tone: 'emerald' };
  }
  if (lower.includes('movie') || lower.includes('game') || lower.includes('music')) {
    return { icon: 'music', tone: 'violet' };
  }
  return { icon: 'star', tone: 'sky' };
}

function getLevelSummary(points: number, userPlan: UserPlan): { level: number; name: string } {
  if (points < 500) return { level: 1, name: 'Starter' };
  if (points < 1500) return { level: 2, name: 'Regular' };
  if (!PLAN_LIMITS[userPlan].allTiers) return { level: 2, name: 'Regular' };
  if (points < 3000) return { level: 3, name: 'Pro Master' };
  return { level: 4, name: 'Champion' };
}

export const PersonalMilestonesPanel: React.FC<PersonalMilestonesPanelProps> = ({
  stats,
  theme,
  userPlan,
  showSelfRewards,
  companyRewards = [],
  redeemedRewards = [],
  onRedeemCompanyReward,
  onSpendPoints,
  onOpenUpgrade,
}) => {
  const [activeTopic, setActiveTopic] = useState<MilestonesTopicId>(() =>
    userPlan === 'team' ? 'rewards' : 'milestones'
  );

  const [treats, setTreats] = useState<PersonalTreatGoal[]>(() => {
    try {
      const raw = localStorage.getItem(PERSONAL_TREATS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          let migrated = false;
          const cleaned = parsed.map((item: PersonalTreatGoal) => {
            if (item?.id === 'treat_relax' && /guilt/i.test(item.title || '')) {
              migrated = true;
              return { ...item, title: 'Enjoy an extra 30-min relaxing break' };
            }
            return item;
          });
          if (migrated) {
            localStorage.setItem(PERSONAL_TREATS_KEY, JSON.stringify(cleaned));
          }
          return cleaned;
        }
      }
    } catch {}
    return DEFAULT_PERSONAL_TREATS;
  });

  const [history, setHistory] = useState<ClaimedPersonalTreat[]>(() => {
    try {
      const raw = localStorage.getItem(PERSONAL_TREATS_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPoints, setNewPoints] = useState('500');

  const waterTarget = Math.max(250, stats.waterTargetMl || 2000);
  const breaksTarget = Math.max(1, stats.breaksTarget || 8);

  const milestones: {
    id: string;
    title: string;
    subtitle: string;
    current: number;
    target: number;
    unit: string;
    icon: FilledIconName;
    tone: IconTone;
  }[] = [
    {
      id: 'ms-focus',
      title: 'Daily Focus Starter',
      subtitle: 'Complete 25 minutes of focus today',
      current: stats.activeMinutes,
      target: 25,
      unit: 'm',
      icon: 'stopwatch',
      tone: 'indigo',
    },
    {
      id: 'ms-water',
      title: 'Hydration Hero',
      subtitle: 'Reach your daily water target',
      current: Math.floor(stats.waterIntakeMl / 250),
      target: Math.round(waterTarget / 250),
      unit: ' glasses',
      icon: 'water-level',
      tone: 'cyan',
    },
    {
      id: 'ms-breaks',
      title: 'Break Keeper',
      subtitle: 'Finish your daily break goal',
      current: stats.breaksCompleted,
      target: breaksTarget,
      unit: ' breaks',
      icon: 'hourglass-full',
      tone: 'emerald',
    },
    {
      id: 'ms-streak',
      title: '7-Day Consistency',
      subtitle: 'Keep your healthy routine for 7 days',
      current: stats.streakDays,
      target: 7,
      unit: ' days',
      icon: 'fire',
      tone: 'orange',
    },
    {
      id: 'ms-master',
      title: 'Pro Master Tier',
      subtitle: 'Earn 1,500 lifetime wellness points',
      current: stats.points,
      target: 1500,
      unit: ' pts',
      icon: 'five-star-badge',
      tone: 'violet',
    },
    {
      id: 'ms-champion',
      title: 'Wellness Champion',
      subtitle: 'Earn 3,000 lifetime wellness points',
      current: stats.points,
      target: 3000,
      unit: ' pts',
      icon: 'crown-three',
      tone: 'amber',
    },
  ];

  const unlockedCount = milestones.filter((m) => m.current >= m.target).length;
  const levelSummary = getLevelSummary(stats.points, userPlan);

  const persistTreats = (next: PersonalTreatGoal[]) => {
    setTreats(next);
    try {
      localStorage.setItem(PERSONAL_TREATS_KEY, JSON.stringify(next));
    } catch {}
  };

  const handleAddTreat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    const pts = Math.max(50, Math.min(50000, parseInt(newPoints, 10) || 500));
    if (!trimmed) return;

    const visual = pickTreatVisual(trimmed);
    const created: PersonalTreatGoal = {
      id: `treat_${Date.now()}`,
      title: trimmed,
      pointsRequired: pts,
      icon: visual.icon,
      tone: visual.tone,
    };
    persistTreats([...treats, created]);
    setNewTitle('');
    setNewPoints('500');
    setIsAdding(false);
  };

  const handleDeleteTreat = (id: string) => {
    persistTreats(treats.filter((t) => t.id !== id));
  };

  const handleCompleteTreat = (treat: PersonalTreatGoal) => {
    if (stats.points < treat.pointsRequired) return;
    onSpendPoints?.(treat.pointsRequired, treat.title);
    const entry: ClaimedPersonalTreat = {
      id: `done_${Date.now()}`,
      title: treat.title,
      pointsSpent: treat.pointsRequired,
      claimedAt: new Date().toISOString(),
    };
    const nextHistory = [entry, ...history].slice(0, 15);
    setHistory(nextHistory);
    try {
      localStorage.setItem(PERSONAL_TREATS_HISTORY_KEY, JSON.stringify(nextHistory));
    } catch {}
  };

  const topics: {
    id: MilestonesTopicId;
    title: string;
    summary: string;
    icon: FilledIconName;
    tone: IconTone;
  }[] = [
    {
      id: 'milestones',
      title: 'Habit Milestones',
      summary: `${unlockedCount}/${milestones.length} badges unlocked`,
      icon: 'gold-medal',
      tone: 'emerald',
    },
    {
      id: 'rewards',
      title: userPlan === 'team' ? 'Company Rewards' : 'My Personal Treats',
      summary:
        userPlan === 'team'
          ? `${companyRewards.length} team perks`
          : `${treats.length} self-reward ${treats.length === 1 ? 'goal' : 'goals'}`,
      icon: userPlan === 'team' ? 'gift' : 'ticket',
      tone: userPlan === 'team' ? 'rose' : 'violet',
    },
    {
      id: 'level',
      title: 'Level & Points',
      summary: `Lvl ${levelSummary.level}: ${levelSummary.name} · ${stats.points.toLocaleString()} pts`,
      icon: 'trophy',
      tone: 'amber',
    },
  ];

  return (
    <div className="relative z-10 w-full max-w-[1380px] mx-auto space-y-5 pb-8 tabular-nums">
      {/* ── Wide Top Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-4 glass-panel px-5 py-4 rounded-3xl border border-[var(--border)] shadow-md">
        <div className="flex items-center gap-3.5 min-w-0">
          <IconBadge name={userPlan === 'team' ? 'gift' : 'trophy'} tone="amber" size="md" />
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-[var(--text)]">
              {userPlan === 'team' ? 'Rewards & Milestones' : 'Milestones & Personal Treats'}
            </h1>
            <p className="text-xs text-[var(--text-muted)] truncate">
              Pick a section on the left to view your habit badges, rewards, or wellness level
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-extrabold px-3 py-1.5 rounded-xl glass-pill border border-[var(--border)] text-[var(--text)]">
            Lvl {levelSummary.level}: {levelSummary.name}
          </span>
          <span className="text-xs font-mono font-bold px-3 py-1.5 rounded-xl bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30">
            {stats.points.toLocaleString()} pts
          </span>
        </div>
      </div>

      {/* ── Wide 2-Pane Split: Left Sections + Right Active Content ── */}
      <div className="grid grid-cols-1 md:grid-cols-[272px_minmax(0,1fr)] gap-5 items-start">
        {/* LEFT PANE: Sections Navigation */}
        <nav
          aria-label="Milestones topics"
          className="glass-panel p-3 rounded-3xl border border-[var(--border)] shadow-md space-y-1.5"
        >
          <div className="px-3 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Sections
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
                    <div className="text-[10px] text-[var(--text-muted)] truncate">{topic.summary}</div>
                  </div>
                </div>
                <SolarIcon
                  name="ui-chevron-right"
                  tone={isActive ? 'accent' : 'current'}
                  variant="linear"
                  size={14}
                  className={`shrink-0 transition-transform ${
                    isActive ? 'translate-x-0.5 opacity-100' : 'opacity-35 group-hover:opacity-75'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* RIGHT PANE: Expanded Selected Section ONLY */}
        <div
          key={activeTopic}
          className="glass-panel p-6 rounded-3xl border border-[var(--border)] shadow-md min-h-[430px] animate-in fade-in"
        >
          {/* ── TOPIC 1: HABIT MILESTONES ── */}
          {activeTopic === 'milestones' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
                <div className="flex items-center gap-3">
                  <IconBadge name="gold-medal" tone="emerald" size="md" />
                  <div>
                    <h2 className="text-base font-black text-[var(--text)]">Personal Milestones</h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Track your daily healthy habits and lifetime wellness badges
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold px-3 py-1 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 shrink-0">
                  {unlockedCount}/{milestones.length} unlocked
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {milestones.map((ms) => {
                  const pct = Math.min(100, Math.round((ms.current / Math.max(1, ms.target)) * 100));
                  const done = ms.current >= ms.target;
                  return (
                    <div
                      key={ms.id}
                      className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                        done
                          ? 'bg-emerald-500/10 border-emerald-500/35 shadow-sm'
                          : 'bg-[var(--surface-card)] border-[var(--border)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <IconBadge name={ms.icon} tone={ms.tone} size="sm" />
                          <div className="min-w-0">
                            <h4 className="text-xs font-extrabold text-[var(--text)] truncate">{ms.title}</h4>
                            <p className="text-[11px] text-[var(--text-muted)] leading-snug mt-0.5">{ms.subtitle}</p>
                          </div>
                        </div>
                        {done && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shrink-0">
                            <CheckCircle size={12} weight="duotone" />
                            Done
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="w-full h-2 rounded-full overflow-hidden bg-[var(--track-bg)]">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              done ? 'bg-emerald-500' : 'bg-[var(--accent)]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
                          <span>
                            {Math.min(ms.current, ms.target).toLocaleString()} / {ms.target.toLocaleString()}
                            {ms.unit}
                          </span>
                          <span className={done ? 'text-emerald-600 dark:text-emerald-400 font-bold' : ''}>
                            {pct}%
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── TOPIC 2A: COMPANY REWARDS (TEAM PLAN ONLY) ── */}
          {activeTopic === 'rewards' && userPlan === 'team' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
                <div className="flex items-center gap-3">
                  <IconBadge name="gift" tone="rose" size="md" />
                  <div>
                    <h2 className="text-base font-black text-[var(--text)]">Company Rewards</h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Synced from your team portal. Redeem points for perks managed by your HR Admin.
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold px-3 py-1 rounded-xl bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30 shrink-0">
                  {stats.points.toLocaleString()} pts available
                </span>
              </div>

              {companyRewards.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-[var(--border)] text-center text-xs text-[var(--text-muted)]">
                  No company rewards added yet. Check back after your team admin publishes rewards.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {companyRewards.map((reward) => {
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
                            : 'bg-[var(--surface-card)] border-[var(--border)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <IconBadge name={rewardVisual.name} tone={rewardVisual.tone} size="md" />
                            <div className="min-w-0">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md font-mono uppercase bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]">
                                {reward.type}
                              </span>
                              <h4 className="text-xs font-extrabold text-[var(--text)] mt-1 leading-snug">
                                {reward.title}
                              </h4>
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-mono font-bold shrink-0 ${
                              isUnlocked ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {reqPts.toLocaleString()} pts
                          </span>
                        </div>

                        <div className="space-y-2 mt-2">
                          <div className="w-full h-2 rounded-full overflow-hidden bg-[var(--track-bg)]">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                isUnlocked ? 'bg-[var(--accent)]' : 'bg-[var(--text-muted)]/50'
                              }`}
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
                          {isUnlocked && onRedeemCompanyReward && (
                            <button
                              type="button"
                              onClick={() =>
                                onRedeemCompanyReward({
                                  id: reward.id,
                                  title: reward.title,
                                  pointsRequired: reqPts,
                                })
                              }
                              className="w-full mt-1 py-2 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-sm"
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

              {redeemedRewards.length > 0 && (
                <div className="pt-4 border-t border-[var(--border)] space-y-2">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Claimed Company Rewards ({redeemedRewards.length})
                  </h4>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                    {redeemedRewards.slice(0, 6).map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl glass-pill border border-[var(--border)] text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <SolarIcon name="check-one" tone="emerald" variant="duotone" size={15} className="shrink-0" />
                          <span className="font-bold text-[var(--text)] truncate">{item.title}</span>
                          <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                            (-{item.pointsSpent.toLocaleString()} pts)
                          </span>
                        </div>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 shrink-0">
                          {item.code}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── TOPIC 2B: PERSONAL SELF-REWARDS (PERSONAL / TRIAL) ── */}
          {activeTopic === 'rewards' && showSelfRewards && userPlan !== 'team' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
                <div className="flex items-center gap-3">
                  <IconBadge name="ticket" tone="violet" size="md" />
                  <div>
                    <h2 className="text-base font-black text-[var(--text)]">My Personal Treats</h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Create self-reward goals and celebrate when you earn enough points. Saved privately on your PC.
                    </p>
                  </div>
                </div>
                {!isAdding && (
                  <button
                    type="button"
                    onClick={() => setIsAdding(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold cursor-pointer transition-all shrink-0 shadow-sm"
                  >
                    <Plus size={14} weight="bold" />
                    <span>Add Goal</span>
                  </button>
                )}
              </div>

              {/* Add Personal Treat Form */}
              {isAdding && (
                <form
                  onSubmit={handleAddTreat}
                  className="p-4 rounded-2xl border border-[var(--accent)]/40 bg-[var(--surface-2)]/70 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[var(--text)]">New Personal Goal</span>
                    <button
                      type="button"
                      onClick={() => setIsAdding(false)}
                      aria-label="Cancel adding personal goal"
                      className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                    >
                      <X size={14} weight="bold" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="e.g. Iced coffee or 1 movie episode"
                      maxLength={80}
                      required
                      className="sm:col-span-2 px-3.5 py-2 rounded-xl text-xs border border-[var(--border)] bg-[var(--surface-card)] text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={50}
                        max={50000}
                        step={50}
                        value={newPoints}
                        onChange={(e) => setNewPoints(e.target.value)}
                        aria-label="Points target"
                        className="w-full px-3 py-2 rounded-xl text-xs font-mono border border-[var(--border)] bg-[var(--surface-card)] text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                      />
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">pts</span>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAdding(false)}
                      className="px-3.5 py-1.5 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!newTitle.trim()}
                      className="px-4 py-1.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      Save Goal
                    </button>
                  </div>
                </form>
              )}

              {/* Personal Treats Wide Grid */}
              {treats.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-[var(--border)] text-center text-xs text-[var(--text-muted)]">
                  No personal goals yet. Click <strong>Add Goal</strong> above to set your own reward milestone.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {treats.map((treat) => {
                    const reqPts = Math.max(50, treat.pointsRequired);
                    const isReady = stats.points >= reqPts;
                    const progress = Math.min(100, Math.round((stats.points / reqPts) * 100));
                    return (
                      <div
                        key={treat.id}
                        className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                          isReady
                            ? 'bg-[var(--accent)]/10 border-[var(--accent)]/40 shadow-sm'
                            : 'bg-[var(--surface-card)] border-[var(--border)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <IconBadge name={treat.icon} tone={treat.tone} size="md" />
                            <div className="min-w-0">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md font-mono uppercase bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]">
                                Self Goal
                              </span>
                              <h4 className="text-xs font-extrabold text-[var(--text)] mt-1 leading-snug">
                                {treat.title}
                              </h4>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteTreat(treat.id)}
                            title="Remove personal goal"
                            aria-label={`Remove ${treat.title}`}
                            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash size={14} weight="duotone" />
                          </button>
                        </div>

                        <div className="space-y-2 mt-2">
                          <div className="w-full h-2 rounded-full overflow-hidden bg-[var(--track-bg)]">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                isReady ? 'bg-[var(--accent)]' : 'bg-[var(--text-muted)]/50'
                              }`}
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)] font-mono">
                            <span>{reqPts.toLocaleString()} pts target</span>
                            <span className={isReady ? 'text-[var(--accent)] font-bold' : ''}>
                              {isReady ? 'Goal reached!' : `${(reqPts - stats.points).toLocaleString()} pts left`}
                            </span>
                          </div>
                          {isReady && (
                            <button
                              type="button"
                              onClick={() => handleCompleteTreat(treat)}
                              className="w-full mt-1 py-2 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-sm"
                            >
                              Celebrate &amp; Use {reqPts.toLocaleString()} pts
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Personal History */}
              {history.length > 0 && (
                <div className="pt-4 border-t border-[var(--border)] space-y-2">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Completed Personal Treats ({history.length})
                  </h4>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                    {history.slice(0, 6).map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl glass-pill border border-[var(--border)] text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <CheckCircle size={15} weight="duotone" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="font-bold text-[var(--text)] truncate">{item.title}</span>
                          <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                            (-{item.pointsSpent.toLocaleString()} pts)
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                          {new Date(item.claimedAt).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Subtle Team Plan Info Footer */}
              {onOpenUpgrade && (
                <div className="pt-4 border-t border-[var(--border)]/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                  <div className="flex items-center gap-2">
                    <FilledIcon name="building-four" tone="amber" size={16} />
                    <span>
                      Using PausePulse with a team of 5+ PCs? Sync HR-managed Company Rewards on the{' '}
                      <strong className="text-[var(--text)]">Team Plan</strong>.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenUpgrade('Team Company Rewards')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] hover:underline cursor-pointer shrink-0"
                  >
                    <span>View Team Plan</span>
                    <ArrowUpRight size={12} weight="bold" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── TOPIC 3: LEVEL & POINTS ── */}
          {activeTopic === 'level' && (
            <GamificationPoints
              points={stats.points}
              breaksCompleted={stats.breaksCompleted}
              activeMinutes={stats.activeMinutes}
              theme={theme}
              userPlan={userPlan}
              embedded
            />
          )}
        </div>
      </div>
    </div>
  );
};
