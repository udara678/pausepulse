import React, { useState, useEffect, useMemo } from 'react';
import { AppTheme, UserPlan, UserStats } from '../types';
import { IconBadge, FilledIcon, SolarIcon, FilledIconName, IconTone } from './ui/IconBadge';

export interface DetailedAnalyticsProps {
  theme: AppTheme;
  userPlan: UserPlan;
  onUpgradeClick: () => void;
  stats?: UserStats;
}

type StatsTopicId = 'overview' | 'focus' | 'mood' | 'habits';

function formatTimeRange(startHour: number, endHour: number): string {
  try {
    const d1 = new Date();
    d1.setHours(startHour, 0, 0, 0);
    const d2 = new Date();
    d2.setHours(endHour, 0, 0, 0);
    const formatter = new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
    return `${formatter.format(d1)} – ${formatter.format(d2)}`;
  } catch {
    return `${startHour}:00 – ${endHour}:00`;
  }
}

function getLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface StoredDailyHistoryEntry {
  date: string;
  focusMins: number;
  breaksCompleted: number;
  waterMl: number;
}

interface ActivityLogItem {
  id: string;
  moodId: string;
  activityId: string;
  activityTitle: string;
  timestamp: number;
}

interface DailyRecord {
  dateKey: string;
  day: string;
  fullDay: string;
  isToday: boolean;
  focusMins: number;
  breakMins: number;
  breaksCompleted: number;
  waterMl: number;
  mood: number | null; // 1–5 or null if no check-in logged that day
}

const MOOD_ID_TO_SCORE: Record<string, number> = {
  exhausted: 1,
  drained: 1,
  burnout: 1,
  anxious: 2,
  stressed: 2,
  overwhelmed: 2,
  overloaded: 2,
  tired: 2,
  sleepy: 2,
  blocked: 2,
  foggy: 2,
  isolated: 3,
  lonely: 3,
  bored: 3,
  restless: 3,
  neutral: 3,
  general: 3,
  'breaks-hub': 4,
  breathing: 4,
  game: 4,
  calm: 4,
  good: 4,
  focused: 4,
  happy: 4,
  energized: 5,
  great: 5,
};

function moodScoreLabel(score: number): string {
  if (score >= 4.5) return 'Great';
  if (score >= 3.5) return 'Good';
  if (score >= 2.5) return 'Okay';
  if (score >= 1.5) return 'Low';
  return 'Very Low';
}

// ─── STACKED BAR CHART ───────────────────
const StackedBarChart: React.FC<{
  data: DailyRecord[];
  selectedDateKey: string;
  onSelect: (d: DailyRecord) => void;
  isDark: boolean;
}> = ({ data, selectedDateKey, onSelect, isDark }) => {
  const [animPct, setAnimPct] = useState(0);
  useEffect(() => {
    let raf: number;
    let start: number | null = null;
    const step = (ts: number) => {
      if (!start) start = ts;
      const p = Math.min((ts - start) / 700, 1);
      setAnimPct(1 - Math.pow(1 - p, 3));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const maxTotal = Math.max(...data.map((d) => d.focusMins + d.breakMins), 1);
  return (
    <div className="flex items-end justify-between gap-3 h-[196px] pt-3">
      {data.map((d) => {
        const total = d.focusMins + d.breakMins;
        const totalH = total > 0 ? Math.max(10, (total / maxTotal) * 156) * animPct : 4;
        const focusH = total > 0 ? (d.focusMins / total) * totalH : 0;
        const breakH = total > 0 ? (d.breakMins / total) * totalH : 0;
        const isSel = selectedDateKey === d.dateKey;
        return (
          <button
            key={d.dateKey}
            type="button"
            onClick={() => onSelect(d)}
            className="flex-1 flex flex-col items-center gap-2 cursor-pointer bg-transparent border-0 p-0 group"
          >
            <span
              className={`text-[10px] font-mono font-bold transition-colors ${
                isSel ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] opacity-75 group-hover:opacity-100'
              }`}
            >
              {d.focusMins > 0 ? `${d.focusMins}m` : '—'}
            </span>
            <div className="w-full max-w-[54px] flex flex-col items-stretch h-[156px] justify-end gap-0.5">
              {total === 0 ? (
                <div
                  className="h-1.5 rounded-full transition-colors"
                  style={{
                    background: isSel
                      ? isDark
                        ? 'rgba(129,140,248,0.55)'
                        : 'rgba(79,70,229,0.40)'
                      : isDark
                      ? 'rgba(255,255,255,0.12)'
                      : 'rgba(15,23,42,0.12)',
                  }}
                />
              ) : (
                <>
                  {breakH > 0 && (
                    <div
                      style={{
                        height: `${breakH}px`,
                        background: isSel ? 'linear-gradient(to top, #06b6d4, #67e8f9)' : 'rgba(34,211,238,0.45)',
                        borderRadius: '6px 6px 0 0',
                        transition: 'background 0.2s',
                      }}
                    />
                  )}
                  {focusH > 0 && (
                    <div
                      style={{
                        height: `${focusH}px`,
                        background: isSel ? 'linear-gradient(to top, #6366f1, #818cf8)' : 'rgba(99,102,241,0.50)',
                        borderRadius: breakH > 0 ? '0 0 4px 4px' : '6px 6px 4px 4px',
                        boxShadow: isSel ? '0 0 12px rgba(99,102,241,0.45)' : 'none',
                        transition: 'background 0.2s, box-shadow 0.2s',
                      }}
                    />
                  )}
                </>
              )}
            </div>
            <span
              className={`text-[11px] font-bold transition-colors ${
                isSel ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] group-hover:text-[var(--text)]'
              }`}
            >
              {d.day}
            </span>
          </button>
        );
      })}
    </div>
  );
};

// ─── MOOD LINE CHART ─────────────────────
const MoodChart: React.FC<{ data: DailyRecord[]; isDark: boolean }> = ({ data, isDark }) => {
  const [animPct, setAnimPct] = useState(0);
  useEffect(() => {
    let raf: number;
    let start: number | null = null;
    const step = (ts: number) => {
      if (!start) start = ts;
      const p = Math.min((ts - start) / 700, 1);
      setAnimPct(1 - Math.pow(1 - p, 3));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const W = 620;
  const H = 148;
  const pad = { l: 24, r: 24, t: 18, b: 26 };
  const moodColors = ['', '#f43f5e', '#f59e0b', '#22d3ee', '#10b981', '#a78bfa'];
  const toX = (i: number) => pad.l + (i / Math.max(1, data.length - 1)) * (W - pad.l - pad.r);
  const toY = (v: number) => pad.t + (1 - (v - 1) / 4) * (H - pad.t - pad.b);

  const loggedPoints = data
    .map((d, i) => (d.mood !== null ? { i, x: toX(i), y: toY(1 + (d.mood - 1) * animPct), mood: d.mood } : null))
    .filter((pt): pt is { i: number; x: number; y: number; mood: number } => pt !== null);

  const pathD = loggedPoints.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = loggedPoints[idx - 1];
    const cpx = (prev.x + pt.x) / 2;
    return `${acc} C ${cpx} ${prev.y} ${cpx} ${pt.y} ${pt.x} ${pt.y}`;
  }, '');

  const areaD =
    loggedPoints.length >= 2
      ? `${pathD} L ${loggedPoints[loggedPoints.length - 1].x} ${H - pad.b} L ${loggedPoints[0].x} ${H - pad.b} Z`
      : '';

  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} className="overflow-visible">
      <defs>
        <linearGradient id="moodGradWide" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#a78bfa" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {[1, 3, 5].map((level) => (
        <line
          key={level}
          x1={pad.l}
          y1={toY(level)}
          x2={W - pad.r}
          y2={toY(level)}
          stroke={isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.09)'}
          strokeDasharray={level === 3 ? '4 4' : '2 4'}
        />
      ))}
      {areaD && <path d={areaD} fill="url(#moodGradWide)" />}
      {loggedPoints.length >= 2 && (
        <path d={pathD} fill="none" stroke="#a78bfa" strokeWidth="2.5" strokeLinecap="round" />
      )}
      {data.map((d, i) => {
        const x = toX(i);
        const logged = loggedPoints.find((p) => p.i === i);
        return (
          <g key={d.dateKey}>
            {logged ? (
              <circle
                cx={logged.x}
                cy={logged.y}
                r="5.5"
                fill={moodColors[Math.round(logged.mood)] || '#a78bfa'}
                stroke={isDark ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.9)'}
                strokeWidth="1.6"
              />
            ) : (
              <circle
                cx={x}
                cy={toY(3)}
                r="3.2"
                fill={isDark ? 'rgba(148,163,184,0.28)' : 'rgba(71,85,105,0.22)'}
              />
            )}
            <text
              x={x}
              y={H - 5}
              textAnchor="middle"
              fontSize="11"
              fill={isDark ? '#94a3b8' : '#52627a'}
              fontWeight="700"
            >
              {d.day}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

// ─── MOST HELPFUL ACTIVITIES ─────────────
const MostHelpfulActivities: React.FC<{
  logs: ActivityLogItem[];
  isDark: boolean;
}> = ({ logs, isDark }) => {
  const activities = useMemo(() => {
    const counts: Record<string, number> = {};
    logs.forEach((l) => {
      if (l.activityTitle) {
        counts[l.activityTitle] = (counts[l.activityTitle] || 0) + 1;
      }
    });
    return Object.entries(counts)
      .map(([title, count]) => ({ title, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [logs]);

  const maxCount = Math.max(...activities.map((a) => a.count), 1);
  const actColors = isDark
    ? ['#818cf8', '#22d3ee', '#34d399', '#fbbf24', '#c084fc']
    : ['#4f46e5', '#0e7490', '#047857', '#b45309', '#7c3aed'];

  return (
    <div className="p-5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)] flex flex-col justify-between h-full gap-4">
      <div>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
              Break Activities
            </div>
            <h4 className="text-sm font-extrabold text-[var(--text)] mt-0.5 flex items-center gap-1.5">
              <FilledIcon name="gold-medal" tone="amber" size={16} />
              <span>Top Break Activities</span>
            </h4>
          </div>
          <span className="text-[11px] font-mono font-bold text-[var(--text-muted)]">
            {logs.length} {logs.length === 1 ? 'done' : 'done'}
          </span>
        </div>

        {activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center gap-2.5">
            <IconBadge name="tea-drink" tone="amber" size="md" />
            <div>
              <div className="text-xs font-bold text-[var(--text)]">No activities completed yet</div>
              <div className="text-[11px] text-[var(--text-muted)] mt-1 max-w-[240px]">
                Finish break activities in Breaks or Mood Check-in to see your favorites here.
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {activities.map((act, i) => {
              const pct = Math.round((act.count / maxCount) * 100);
              const barColor = actColors[i % actColors.length];
              return (
                <div key={act.title}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-[var(--text)] truncate pr-2">{act.title}</span>
                    <span className="text-[11px] font-mono font-extrabold" style={{ color: barColor }}>
                      {act.count}×
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--track-bg)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${pct}%`,
                        background: `linear-gradient(to right, ${barColor}, ${barColor}aa)`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="text-[11px] font-medium text-[var(--text-muted)] pt-3 border-t border-[var(--border)]/60">
        Total break activities finished:{' '}
        <span className="font-bold text-emerald-600 dark:text-emerald-400">
          {logs.length} {logs.length === 1 ? 'time' : 'times'}
        </span>
      </div>
    </div>
  );
};

// ─── MAIN COMPONENT ───────────────────────
export const DetailedAnalytics: React.FC<DetailedAnalyticsProps> = ({
  theme,
  userPlan,
  onUpgradeClick,
  stats,
}) => {
  const isDark = theme === 'dark';
  const isLocked = userPlan === 'trial';
  const [activeTopic, setActiveTopic] = useState<StatsTopicId>('overview');

  const activityLogs = useMemo<ActivityLogItem[]>(() => {
    try {
      const raw = localStorage.getItem('pausepulse_activity_history');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      /* ignore */
    }
    return [];
  }, [stats?.points, stats?.breaksCompleted]);

  const weeklyData = useMemo<DailyRecord[]>(() => {
    const historyMap = new Map<string, StoredDailyHistoryEntry>();
    try {
      const raw = localStorage.getItem('pausepulse_daily_history_v1');
      if (raw) {
        const list: StoredDailyHistoryEntry[] = JSON.parse(raw);
        if (Array.isArray(list)) {
          list.forEach((item) => {
            if (item && typeof item.date === 'string') {
              historyMap.set(item.date, item);
            }
          });
        }
      }
    } catch {
      /* ignore */
    }

    const moodByDate = new Map<string, number[]>();
    activityLogs.forEach((log) => {
      if (!log.timestamp) return;
      const key = getLocalDateKey(new Date(log.timestamp));
      const score = MOOD_ID_TO_SCORE[log.moodId?.toLowerCase()] ?? 4;
      const arr = moodByDate.get(key) || [];
      arr.push(score);
      moodByDate.set(key, arr);
    });

    const today = new Date();
    const todayKey = getLocalDateKey(today);
    const shortFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
    const fullFmt = new Intl.DateTimeFormat(undefined, { weekday: 'long' });

    const days: DailyRecord[] = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      const dateKey = getLocalDateKey(d);
      const isToday = dateKey === todayKey;
      const stored = historyMap.get(dateKey);

      const focusMins = isToday
        ? Math.max(stats?.activeMinutes ?? 0, stored?.focusMins ?? 0)
        : stored?.focusMins ?? 0;
      const breaksCompleted = isToday
        ? Math.max(stats?.breaksCompleted ?? 0, stored?.breaksCompleted ?? 0)
        : stored?.breaksCompleted ?? 0;
      const waterMl = isToday
        ? Math.max(stats?.waterIntakeMl ?? 0, stored?.waterMl ?? 0)
        : stored?.waterMl ?? 0;

      const dayMoods = moodByDate.get(dateKey);
      const avgMood =
        dayMoods && dayMoods.length > 0
          ? Math.round((dayMoods.reduce((s, v) => s + v, 0) / dayMoods.length) * 10) / 10
          : null;

      days.push({
        dateKey,
        day: isToday ? 'Today' : shortFmt.format(d),
        fullDay: isToday ? `${fullFmt.format(d)} (Today)` : fullFmt.format(d),
        isToday,
        focusMins,
        breakMins: breaksCompleted * 5,
        breaksCompleted,
        waterMl,
        mood: avgMood,
      });
    }
    return days;
  }, [stats?.activeMinutes, stats?.breaksCompleted, stats?.waterIntakeMl, activityLogs]);

  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => getLocalDateKey(new Date()));
  const selectedDay = weeklyData.find((d) => d.dateKey === selectedDateKey) || weeklyData[weeklyData.length - 1];

  const weeklyFocusMins = weeklyData.reduce((s, d) => s + d.focusMins, 0);
  const weeklyBreaksCount = weeklyData.reduce((s, d) => s + d.breaksCompleted, 0);
  const weeklyFocusLabel =
    weeklyFocusMins >= 60 ? `${(weeklyFocusMins / 60).toFixed(1)}h / 7d` : `${weeklyFocusMins}m / 7d`;

  const todayFocusMins = stats?.activeMinutes ?? 0;
  const todayFocusDisplay =
    todayFocusMins >= 60 ? `${(todayFocusMins / 60).toFixed(1)}h` : `${todayFocusMins}m`;

  const loggedMoodDays = weeklyData.filter((d) => d.mood !== null);
  const avgMoodScore =
    loggedMoodDays.length > 0
      ? Math.round((loggedMoodDays.reduce((s, d) => s + (d.mood as number), 0) / loggedMoodDays.length) * 10) / 10
      : null;

  const timeOfDayStats = useMemo(() => {
    let morning = 0;
    let afternoon = 0;
    let evening = 0;
    activityLogs.forEach((l) => {
      if (!l.timestamp) return;
      const h = new Date(l.timestamp).getHours();
      if (h >= 5 && h < 12) morning++;
      else if (h >= 12 && h < 17) afternoon++;
      else evening++;
    });
    const total = morning + afternoon + evening;
    if (total === 0) {
      return { total: 0, morningPct: 0, afternoonPct: 0, eveningPct: 0, peakLabel: null as string | null };
    }
    const morningPct = Math.round((morning / total) * 100);
    const afternoonPct = Math.round((afternoon / total) * 100);
    const eveningPct = Math.max(0, 100 - morningPct - afternoonPct);
    let peakLabel = `Morning (${formatTimeRange(8, 12)})`;
    if (afternoon >= morning && afternoon >= evening) peakLabel = `Afternoon (${formatTimeRange(13, 17)})`;
    else if (evening >= morning && evening >= afternoon) peakLabel = `Evening (${formatTimeRange(18, 21)})`;
    return { total, morningPct, afternoonPct, eveningPct, peakLabel };
  }, [activityLogs]);

  const waterTargetMl = Math.max(250, stats?.waterTargetMl || 2000);
  const waterIntakeMl = stats?.waterIntakeMl || 0;
  const breaksCompleted = stats?.breaksCompleted || 0;
  const breaksTarget = Math.max(1, stats?.breaksTarget || 8);
  const streakDays = stats?.streakDays || 0;

  const topics: {
    id: StatsTopicId;
    title: string;
    summary: string;
    icon: FilledIconName;
    tone: IconTone;
  }[] = [
    {
      id: 'overview',
      title: 'Today & Summary',
      summary: `${todayFocusDisplay} focus · ${breaksCompleted}/${breaksTarget} breaks`,
      icon: 'stopwatch',
      tone: 'indigo',
    },
    {
      id: 'focus',
      title: 'Focus vs Breaks',
      summary: `${weeklyFocusLabel} · ${weeklyBreaksCount} breaks`,
      icon: 'chart-histogram-two',
      tone: 'cyan',
    },
    {
      id: 'mood',
      title: 'Mood History',
      summary: avgMoodScore !== null ? `${moodScoreLabel(avgMoodScore)} (${avgMoodScore}/5)` : 'No check-ins yet',
      icon: 'face-with-smiling-open-eyes',
      tone: 'violet',
    },
    {
      id: 'habits',
      title: 'Best Hours & Breaks',
      summary: activityLogs.length > 0 ? `${activityLogs.length} break activities` : 'Peak times & favorites',
      icon: 'gold-medal',
      tone: 'amber',
    },
  ];

  return (
    <div className="relative z-10 w-full max-w-[1380px] mx-auto space-y-5 pb-8 tabular-nums">
      {/* ── Wide Top Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-4 glass-panel px-5 py-4 rounded-3xl border border-[var(--border)] shadow-md">
        <div className="flex items-center gap-3.5 min-w-0">
          <IconBadge name="chart-histogram-two" tone="indigo" size="md" />
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-[var(--text)] flex items-center gap-2.5 flex-wrap">
              <span>My Stats</span>
              {isLocked && (
                <span className="text-[10px] font-extrabold tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 inline-flex items-center gap-1">
                  <FilledIcon name="lock" tone="amber" size={12} /> PRO
                </span>
              )}
            </h1>
            <p className="text-xs text-[var(--text-muted)] truncate">
              Pick a section on the left to view your focus, break, mood, or activity summary
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl glass-pill border border-[var(--border)] text-xs font-bold text-[var(--text-muted)] shrink-0">
          <SolarIcon name="ui-calendar-range" tone="accent" variant="duotone" size={15} />
          <span>Last 7 Days</span>
        </div>
      </div>

      {/* ── Wide 2-Pane Split (with Lock Overlay for Trial users) ── */}
      <div className="relative">
        {isLocked && (
          <div className="absolute inset-0 z-20 backdrop-blur-[2px] rounded-3xl bg-[var(--bg)]/35 flex items-center justify-center p-6">
            <div className="glass-panel px-8 py-6 rounded-3xl border border-[var(--accent)]/40 shadow-2xl flex flex-col items-center text-center gap-3.5 max-w-md">
              <IconBadge name="lock" tone="indigo" size="lg" />
              <div className="space-y-1">
                <h3 className="text-base font-black text-[var(--text)]">Unlock 7-Day Progress Charts</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  See your daily focus vs. break time, mood history, active hours, and top break activities with{' '}
                  <strong className="text-[var(--text)]">PausePulse Pro</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={onUpgradeClick}
                className="px-6 py-2.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-extrabold shadow-lg transition-all active:scale-95 cursor-pointer inline-flex items-center gap-2"
              >
                <SolarIcon name="crown-three" tone="current" variant="duotone" size={16} />
                <span>Unlock with Pro</span>
              </button>
            </div>
          </div>
        )}

        <div
          className={`grid grid-cols-1 md:grid-cols-[272px_minmax(0,1fr)] gap-5 items-start ${
            isLocked ? 'blur-[2px] pointer-events-none opacity-80 select-none' : ''
          }`}
        >
          {/* LEFT PANE: Report Topics */}
          <nav
            aria-label="Stats topics"
            className="glass-panel p-3 rounded-3xl border border-[var(--border)] shadow-md space-y-1.5"
          >
            <div className="px-3 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Reports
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

          {/* RIGHT PANE: Expanded Selected Report ONLY */}
          <div
            key={activeTopic}
            className="glass-panel p-6 rounded-3xl border border-[var(--border)] shadow-md min-h-[430px] animate-in fade-in"
          >
            {/* ── TOPIC 1: TODAY & SUMMARY ── */}
            {activeTopic === 'overview' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
                  <div className="flex items-center gap-3">
                    <IconBadge name="stopwatch" tone="indigo" size="md" />
                    <div>
                      <h2 className="text-base font-black text-[var(--text)]">Today &amp; 7-Day Summary</h2>
                      <p className="text-xs text-[var(--text-muted)]">
                        Your daily focus time, completed breaks, hydration, and streak at a glance
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold px-3 py-1 rounded-xl bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30">
                    {weeklyFocusLabel}
                  </span>
                </div>

                {weeklyFocusMins === 0 && breaksCompleted === 0 && activityLogs.length === 0 && (
                  <div className="p-4 rounded-2xl bg-[var(--accent)]/10 border border-[var(--accent)]/25 flex items-center gap-3">
                    <IconBadge name="chart-histogram-two" tone="cyan" size="sm" />
                    <div>
                      <div className="text-xs font-extrabold text-[var(--text)]">Welcome to My Stats</div>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        Finish your first focus session, drink water, or take a break to watch your 7-day charts fill up.
                      </p>
                    </div>
                  </div>
                )}

                {/* 4 Wide KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                  {[
                    {
                      icon: <IconBadge name="stopwatch" tone="indigo" size="sm" />,
                      label: 'Focus Today',
                      value: todayFocusDisplay,
                      badge: weeklyFocusLabel,
                      pct: Math.min(100, Math.round((todayFocusMins / 120) * 100)),
                      barClass: 'bg-indigo-500',
                    },
                    {
                      icon: <IconBadge name="hourglass-full" tone="emerald" size="sm" />,
                      label: 'Breaks Today',
                      value: `${breaksCompleted}/${breaksTarget}`,
                      badge: `${Math.min(100, Math.round((breaksCompleted / breaksTarget) * 100))}% goal`,
                      pct: Math.min(100, Math.round((breaksCompleted / breaksTarget) * 100)),
                      barClass: 'bg-emerald-500',
                    },
                    {
                      icon: <IconBadge name="water-level" tone="cyan" size="sm" />,
                      label: 'Water Today',
                      value: `${Math.floor(waterIntakeMl / 250)}/${Math.round(waterTargetMl / 250)} glasses`,
                      badge:
                        waterIntakeMl >= waterTargetMl
                          ? 'Goal reached'
                          : `${Math.round((waterIntakeMl / waterTargetMl) * 100)}%`,
                      pct: Math.min(100, Math.round((waterIntakeMl / waterTargetMl) * 100)),
                      barClass: 'bg-cyan-500',
                    },
                    {
                      icon: <IconBadge name="fire" tone="orange" size="sm" />,
                      label: 'Day Streak',
                      value: `${streakDays} ${streakDays === 1 ? 'day' : 'days'}`,
                      badge: streakDays > 0 ? 'Active streak' : 'Start today',
                      pct: Math.min(100, Math.round((streakDays / 7) * 100)),
                      barClass: 'bg-amber-500',
                    },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="p-4 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)] flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        {kpi.icon}
                        <span className="text-[10px] font-mono font-bold text-[var(--accent)] truncate">
                          {kpi.badge}
                        </span>
                      </div>
                      <div>
                        <div className="text-xl font-black font-mono text-[var(--text)] leading-tight">
                          {kpi.value}
                        </div>
                        <div className="text-[11px] font-semibold text-[var(--text-muted)] mt-0.5">
                          {kpi.label}
                        </div>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${kpi.barClass}`}
                          style={{ width: `${kpi.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Quick 7-Day Highlights Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
                  <div className="p-4 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        7-Day Breaks
                      </div>
                      <div className="text-base font-black text-[var(--text)] mt-0.5">
                        {weeklyBreaksCount} {weeklyBreaksCount === 1 ? 'break' : 'breaks'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTopic('focus')}
                      className="text-[11px] font-bold text-[var(--accent)] hover:underline cursor-pointer shrink-0"
                    >
                      Open chart →
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Weekly Mood
                      </div>
                      <div className="text-base font-black text-[var(--text)] mt-0.5">
                        {avgMoodScore !== null ? `${moodScoreLabel(avgMoodScore)} (${avgMoodScore}/5)` : 'Not logged'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTopic('mood')}
                      className="text-[11px] font-bold text-[var(--accent)] hover:underline cursor-pointer shrink-0"
                    >
                      View mood →
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Most Active Window
                      </div>
                      <div className="text-sm font-black text-[var(--text)] mt-0.5 truncate">
                        {timeOfDayStats.peakLabel ? timeOfDayStats.peakLabel.split(' ')[0] : 'No data yet'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTopic('habits')}
                      className="text-[11px] font-bold text-[var(--accent)] hover:underline cursor-pointer shrink-0"
                    >
                      See hours →
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── TOPIC 2: FOCUS VS BREAKS ── */}
            {activeTopic === 'focus' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
                  <div className="flex items-center gap-3">
                    <IconBadge name="chart-histogram-two" tone="cyan" size="md" />
                    <div>
                      <h2 className="text-base font-black text-[var(--text)]">Focus vs Break Time</h2>
                      <p className="text-xs text-[var(--text-muted)]">
                        Click any day bar below to inspect that day&apos;s focus, breaks, and water intake
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3.5 text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
                      <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500 inline-block" /> Focus
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-cyan-700 dark:text-cyan-400">
                      <span className="w-2.5 h-2.5 rounded-sm bg-cyan-500 inline-block" /> Break
                    </span>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)]">
                  <StackedBarChart
                    data={weeklyData}
                    selectedDateKey={selectedDay.dateKey}
                    onSelect={(d) => setSelectedDateKey(d.dateKey)}
                    isDark={isDark}
                  />
                </div>

                {/* Selected Day Breakdown Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 rounded-2xl bg-[var(--surface-card)] border border-[var(--accent)]/30">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                      Selected Day
                    </div>
                    <div className="text-sm font-black text-[var(--text)] mt-1">{selectedDay.fullDay}</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)]">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Focus &amp; Breaks
                    </div>
                    <div className="text-sm font-black font-mono text-[var(--text)] mt-1">
                      {selectedDay.focusMins}m focus · {selectedDay.breaksCompleted}{' '}
                      {selectedDay.breaksCompleted === 1 ? 'break' : 'breaks'}
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)]">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Water Logged
                    </div>
                    <div className="text-sm font-black font-mono text-[var(--text)] mt-1">
                      {Math.floor(selectedDay.waterMl / 250)} glasses ({selectedDay.waterMl}ml)
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── TOPIC 3: MOOD HISTORY ── */}
            {activeTopic === 'mood' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
                  <div className="flex items-center gap-3">
                    <IconBadge name="face-with-smiling-open-eyes" tone="violet" size="md" />
                    <div>
                      <h2 className="text-base font-black text-[var(--text)]">How You Felt This Week</h2>
                      <p className="text-xs text-[var(--text-muted)]">
                        Daily mood trend from your break check-ins (1 = Very Low to 5 = Great)
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { name: 'angry-face', tone: 'rose', label: 'Very Low (1)' },
                        { name: 'anguished-face', tone: 'orange', label: 'Low (2)' },
                        { name: 'expressionless-face', tone: 'cyan', label: 'Okay (3)' },
                        { name: 'face-with-smiling-open-eyes', tone: 'emerald', label: 'Good (4)' },
                        { name: 'grinning-face-with-open-mouth', tone: 'violet', label: 'Great (5)' },
                      ] as { name: FilledIconName; tone: IconTone; label: string }[]
                    ).map(({ name, tone, label }) => (
                      <span
                        key={label}
                        title={label}
                        className="pp-icon-tile border w-7 h-7 rounded-lg inline-flex items-center justify-center"
                      >
                        <FilledIcon name={name} tone={tone} size={16} />
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)]">
                  <MoodChart data={weeklyData} isDark={isDark} />
                </div>

                <div className="p-4 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                  {avgMoodScore !== null ? (
                    <>
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Weekly Mood Average ({loggedMoodDays.length}d logged)
                        </div>
                        <div className="text-base font-black text-[var(--accent)] mt-0.5">
                          {moodScoreLabel(avgMoodScore)} ({avgMoodScore}/5)
                        </div>
                      </div>
                      <span className="text-xs text-[var(--text-muted)]">
                        Regular mood check-ins help spot stress early.
                      </span>
                    </>
                  ) : (
                    <div className="text-xs font-medium text-[var(--text-muted)]">
                      No moods logged this week yet — open <strong className="text-[var(--text)]">Mood Check-in</strong>{' '}
                      inside Breaks to record how you feel.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── TOPIC 4: BEST HOURS & TOP BREAKS ── */}
            {activeTopic === 'habits' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
                  <div className="flex items-center gap-3">
                    <IconBadge name="gold-medal" tone="amber" size="md" />
                    <div>
                      <h2 className="text-base font-black text-[var(--text)]">Best Hours &amp; Top Breaks</h2>
                      <p className="text-xs text-[var(--text-muted)]">
                        Discover when you are most active and which break resets you enjoy most
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-[var(--text-muted)]">
                    {timeOfDayStats.total > 0 ? `${timeOfDayStats.total} activities` : 'No data yet'}
                  </span>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {/* Left: Best Focus Time */}
                  <div className="p-5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)] flex flex-col justify-between gap-4">
                    <div>
                      <div className="mb-4">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                          Best Hours
                        </div>
                        <h4 className="text-sm font-extrabold text-[var(--text)] mt-0.5">
                          When You Are Most Active
                        </h4>
                      </div>

                      <div className="space-y-3.5">
                        {[
                          {
                            icon: <IconBadge name="sun-one" tone="amber" size="xs" />,
                            label: 'Morning',
                            sub: formatTimeRange(8, 12),
                            pct: timeOfDayStats.morningPct,
                            color: isDark ? '#fbbf24' : '#b45309',
                          },
                          {
                            icon: <IconBadge name="sunset" tone="orange" size="xs" />,
                            label: 'Afternoon',
                            sub: formatTimeRange(13, 17),
                            pct: timeOfDayStats.afternoonPct,
                            color: isDark ? '#818cf8' : '#4f46e5',
                          },
                          {
                            icon: <IconBadge name="sleep" tone="violet" size="xs" />,
                            label: 'Evening',
                            sub: formatTimeRange(18, 21),
                            pct: timeOfDayStats.eveningPct,
                            color: isDark ? '#34d399' : '#047857',
                          },
                        ].map((row) => (
                          <div key={row.label}>
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <div className="flex items-center gap-2 text-xs font-bold text-[var(--text)] min-w-0">
                                {row.icon}
                                <span>{row.label}</span>
                                <span className="text-[11px] font-medium text-[var(--text-muted)] truncate">
                                  ({row.sub})
                                </span>
                              </div>
                              <span
                                className="text-[11px] font-mono font-extrabold shrink-0"
                                style={{ color: row.color }}
                              >
                                {row.pct}%
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-[var(--track-bg)] overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-700"
                                style={{
                                  width: `${row.pct}%`,
                                  background: `linear-gradient(to right, ${row.color}, ${row.color}aa)`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="text-[11px] font-medium text-[var(--text-muted)] pt-3 border-t border-[var(--border)]/60">
                      {timeOfDayStats.peakLabel ? (
                        <>
                          Most active time:{' '}
                          <span className="font-bold text-amber-600 dark:text-amber-400">
                            {timeOfDayStats.peakLabel}
                          </span>
                        </>
                      ) : (
                        <>Finish a few focus sessions or breaks to see your most active hours.</>
                      )}
                    </div>
                  </div>

                  {/* Right: Most Completed Activities */}
                  <MostHelpfulActivities logs={activityLogs} isDark={isDark} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
