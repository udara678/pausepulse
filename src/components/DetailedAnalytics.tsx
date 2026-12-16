import React, { useState, useEffect, useMemo } from 'react';
import {
  Timer,
  LockSimple,
  CalendarDots,
  Drop,
  SunHorizon,
  Sun,
  MoonStars,
  Coffee,
  Flame,
  ChartBar,
  Trophy,
  Crown,
  CheckCircle,
  SmileyXEyes,
  SmileySad,
  SmileyMeh,
  Smiley,
  SmileyWink,
} from '@phosphor-icons/react';
import { AppTheme, UserPlan, UserStats } from '../types';
import { IconBadge } from './ui/IconBadge';

export interface DetailedAnalyticsProps {
  theme: AppTheme;
  userPlan: UserPlan;
  onUpgradeClick: () => void;
  stats?: UserStats;
}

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
      const p = Math.min((ts - start) / 800, 1);
      setAnimPct(1 - Math.pow(1 - p, 3));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const maxTotal = Math.max(...data.map(d => d.focusMins + d.breakMins), 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '6px', height: '120px', paddingTop: '8px' }}>
      {data.map(d => {
        const total = d.focusMins + d.breakMins;
        const totalH = total > 0 ? Math.max(6, (total / maxTotal) * 96) * animPct : 3;
        const focusH = total > 0 ? (d.focusMins / total) * totalH : 0;
        const breakH = total > 0 ? (d.breakMins / total) * totalH : 0;
        const isSel = selectedDateKey === d.dateKey;
        return (
          <button
            key={d.dateKey}
            type="button"
            onClick={() => onSelect(d)}
            style={{
              flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
              gap: '4px', cursor: 'pointer', background: 'none', border: 'none', padding: 0
            }}
          >
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch', height: '100px', justifyContent: 'flex-end', gap: '1px' }}>
              {total === 0 ? (
                <div style={{
                  height: '3px',
                  background: isSel
                    ? (isDark ? 'rgba(129,140,248,0.5)' : 'rgba(79,70,229,0.35)')
                    : (isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.1)'),
                  borderRadius: '4px',
                }} />
              ) : (
                <>
                  {breakH > 0 && (
                    <div style={{
                      height: `${breakH}px`,
                      background: isSel ? 'linear-gradient(to top, #22d3ee, #67e8f9)' : 'rgba(34,211,238,0.35)',
                      borderRadius: '4px 4px 0 0',
                      transition: 'background 0.2s'
                    }} />
                  )}
                  {focusH > 0 && (
                    <div style={{
                      height: `${focusH}px`,
                      background: isSel ? 'linear-gradient(to top, #6366f1, #818cf8)' : 'rgba(99,102,241,0.45)',
                      borderRadius: breakH > 0 ? '0' : '4px 4px 0 0',
                      boxShadow: isSel ? '0 0 8px rgba(99,102,241,0.5)' : 'none',
                      transition: 'background 0.2s, box-shadow 0.2s'
                    }} />
                  )}
                </>
              )}
            </div>
            <span style={{
              fontSize: '9px',
              fontWeight: d.isToday || isSel ? '800' : '700',
              color: isSel ? (isDark ? '#818cf8' : '#4f46e5') : (isDark ? '#94a3b8' : '#475569'),
              transition: 'color 0.2s'
            }}>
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
      const p = Math.min((ts - start) / 800, 1);
      setAnimPct(1 - Math.pow(1 - p, 3));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const W = 340, H = 72;
  const pad = { l: 10, r: 10, t: 8, b: 16 };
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
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="moodGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#a78bfa" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {/* Subtle neutral baseline */}
      <line
        x1={pad.l}
        y1={toY(3)}
        x2={W - pad.r}
        y2={toY(3)}
        stroke={isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)'}
        strokeDasharray="3 3"
      />
      {areaD && <path d={areaD} fill="url(#moodGrad)" />}
      {loggedPoints.length >= 2 && (
        <path d={pathD} fill="none" stroke="#a78bfa" strokeWidth="2" strokeLinecap="round" />
      )}
      {data.map((d, i) => {
        const x = toX(i);
        const logged = loggedPoints.find(p => p.i === i);
        return (
          <g key={d.dateKey}>
            {logged ? (
              <circle
                cx={logged.x}
                cy={logged.y}
                r="4"
                fill={moodColors[Math.round(logged.mood)] || '#a78bfa'}
                stroke={isDark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.8)'}
                strokeWidth="1.2"
              />
            ) : (
              <circle
                cx={x}
                cy={toY(3)}
                r="2.5"
                fill={isDark ? 'rgba(148,163,184,0.25)' : 'rgba(71,85,105,0.2)'}
              />
            )}
            <text x={x} y={H - 3} textAnchor="middle" fontSize="8" fill={isDark ? '#94a3b8' : '#475569'} fontWeight="700">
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
  cardStyle: React.CSSProperties;
  sectionLabelStyle: React.CSSProperties;
}> = ({ logs, isDark, cardStyle, sectionLabelStyle }) => {
  const activities = useMemo(() => {
    const counts: Record<string, number> = {};
    logs.forEach(l => {
      if (l.activityTitle) {
        counts[l.activityTitle] = (counts[l.activityTitle] || 0) + 1;
      }
    });
    return Object.entries(counts)
      .map(([title, count]) => ({ title, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [logs]);

  const maxCount = Math.max(...activities.map(a => a.count), 1);
  const actColors = isDark
    ? ['#818cf8', '#22d3ee', '#34d399', '#fbbf24', '#c084fc']
    : ['#4f46e5', '#0e7490', '#047857', '#b45309', '#7c3aed'];
  const mutedText = isDark ? '#94a3b8' : '#475569';

  return (
    <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%' }}>
      <div>
        <div style={{ marginBottom: '10px' }}>
          <div style={sectionLabelStyle}>Break Activities</div>
          <div style={{ fontSize: '12px', fontWeight: 800, color: isDark ? '#fff' : '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Trophy size={15} weight="duotone" color={isDark ? '#fbbf24' : '#d97706'} /> Top Break Activities
          </div>
        </div>
        {activities.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '20px 0', textAlign: 'center', gap: '8px' }}>
            <IconBadge icon={Coffee} tone="accent" size="md" />
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: isDark ? '#cbd5e1' : '#334155' }}>No activities completed yet</div>
              <div style={{ fontSize: '10px', color: mutedText, marginTop: '2px', maxWidth: '220px' }}>
                Finish break activities in Breaks or Mood Coach to see your favorites here.
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {activities.map((act, i) => {
              const pct = Math.round((act.count / maxCount) * 100);
              return (
                <div key={act.title}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                    <span style={{ fontSize: '10px', fontWeight: 700, color: isDark ? '#e2e8f0' : '#1e293b' }}>{act.title}</span>
                    <span style={{ fontSize: '9px', fontWeight: 800, color: actColors[i % actColors.length], fontFamily: 'monospace' }}>{act.count}×</span>
                  </div>
                  <div style={{ height: '5px', borderRadius: '99px', background: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.1)', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%', width: `${pct}%`, borderRadius: '99px',
                      background: `linear-gradient(to right, ${actColors[i % actColors.length]}, ${actColors[i % actColors.length]}aa)`,
                      boxShadow: `0 0 6px ${actColors[i % actColors.length]}40`,
                      transition: 'width 0.8s cubic-bezier(0.23, 1, 0.32, 1)'
                    }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <div style={{ fontSize: '10px', color: mutedText, marginTop: '10px', fontWeight: 600 }}>
        Total break activities finished: <span style={{ color: isDark ? '#34d399' : '#047857' }}>{logs.length} {logs.length === 1 ? 'time' : 'times'}</span>
      </div>
    </div>
  );
};

// ─── MAIN COMPONENT ───────────────────────
export const DetailedAnalytics: React.FC<DetailedAnalyticsProps> = ({ theme, userPlan, onUpgradeClick, stats }) => {
  const isDark = theme === 'dark';
  const isLocked = userPlan === 'trial';

  const activityLogs = useMemo<ActivityLogItem[]>(() => {
    try {
      const raw = localStorage.getItem('pausepulse_activity_history');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch { /* ignore */ }
    return [];
  }, [stats?.points, stats?.breaksCompleted]);

  const weeklyData = useMemo<DailyRecord[]>(() => {
    const historyMap = new Map<string, StoredDailyHistoryEntry>();
    try {
      const raw = localStorage.getItem('pausepulse_daily_history_v1');
      if (raw) {
        const list: StoredDailyHistoryEntry[] = JSON.parse(raw);
        if (Array.isArray(list)) {
          list.forEach(item => {
            if (item && typeof item.date === 'string') {
              historyMap.set(item.date, item);
            }
          });
        }
      }
    } catch { /* ignore */ }

    const moodByDate = new Map<string, number[]>();
    activityLogs.forEach(log => {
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
        : (stored?.focusMins ?? 0);
      const breaksCompleted = isToday
        ? Math.max(stats?.breaksCompleted ?? 0, stored?.breaksCompleted ?? 0)
        : (stored?.breaksCompleted ?? 0);
      const waterMl = isToday
        ? Math.max(stats?.waterIntakeMl ?? 0, stored?.waterMl ?? 0)
        : (stored?.waterMl ?? 0);

      const dayMoods = moodByDate.get(dateKey);
      const avgMood = dayMoods && dayMoods.length > 0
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
  const selectedDay = weeklyData.find(d => d.dateKey === selectedDateKey) || weeklyData[weeklyData.length - 1];

  const weeklyFocusMins = weeklyData.reduce((s, d) => s + d.focusMins, 0);
  const weeklyFocusLabel = weeklyFocusMins >= 60
    ? `${(weeklyFocusMins / 60).toFixed(1)}h / 7d`
    : `${weeklyFocusMins}m / 7d`;

  const todayFocusMins = stats?.activeMinutes ?? 0;
  const todayFocusDisplay = todayFocusMins >= 60
    ? `${(todayFocusMins / 60).toFixed(1)}h`
    : `${todayFocusMins}m`;

  const loggedMoodDays = weeklyData.filter(d => d.mood !== null);
  const avgMoodScore = loggedMoodDays.length > 0
    ? Math.round((loggedMoodDays.reduce((s, d) => s + (d.mood as number), 0) / loggedMoodDays.length) * 10) / 10
    : null;

  // Time-of-day distribution derived from real logged activity timestamps
  const timeOfDayStats = useMemo(() => {
    let morning = 0;
    let afternoon = 0;
    let evening = 0;
    activityLogs.forEach(l => {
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

  const card: React.CSSProperties = {
    background: isDark ? 'rgba(21, 17, 40, 0.94)' : '#ffffff',
    border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(15, 23, 42, 0.08)',
    borderRadius: '20px',
    boxShadow: isDark
      ? 'inset 0 1px 0 rgba(255,255,255,0.06), 0 4px 16px -2px rgba(0,0,0,0.30)'
      : 'inset 0 1px 0 rgba(255,255,255,0.80), 0 2px 10px -2px rgba(0,0,0,0.04)',
    padding: '16px',
    fontVariantNumeric: 'tabular-nums',
  };

  const mutedColor = isDark ? '#94a3b8' : '#475569';

  const sectionLabelStyle: React.CSSProperties = {
    fontSize: '9px',
    fontWeight: 800,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: isDark ? '#818cf8' : '#4f46e5',
    marginBottom: '4px',
  };

  const waterTargetMl = Math.max(250, stats?.waterTargetMl || 2000);
  const waterIntakeMl = stats?.waterIntakeMl || 0;
  const breaksCompleted = stats?.breaksCompleted || 0;
  const breaksTarget = Math.max(1, stats?.breaksTarget || 8);
  const streakDays = stats?.streakDays || 0;

  return (
    <div style={{ maxWidth: '760px', margin: '0 auto', position: 'relative' }}>
      {/* HEADER */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <div style={sectionLabelStyle}>My Stats</div>
          <h2 style={{ fontSize: '18px', fontWeight: 900, color: isDark ? '#fff' : '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            7-Day Progress Summary
            {isLocked && (
              <span style={{ fontSize: '9px', fontWeight: 800, letterSpacing: '0.1em', padding: '2px 8px', borderRadius: '99px',
                background: 'rgba(245,158,11,0.15)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.3)',
                display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <LockSimple size={10} weight="duotone" /> PRO
              </span>
            )}
          </h2>
          <p style={{ fontSize: '11px', color: mutedColor, margin: '2px 0 0', fontWeight: 500 }}>
            Simple summary of your focus time, water, and breaks over the last 7 days.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: mutedColor }}>
          <CalendarDots size={15} weight="duotone" />
          <span style={{ fontWeight: 700 }}>Last 7 Days</span>
        </div>
      </div>

      {/* LOCK OVERLAY */}
      <div style={{ position: 'relative' }}>
        {isLocked && (
          <div style={{
            position: 'absolute', inset: 0, zIndex: 20,
            backdropFilter: 'blur(10px)',
            background: isDark ? 'rgba(2,6,23,0.78)' : 'rgba(248,250,252,0.85)',
            border: isDark ? '1px solid rgba(99,102,241,0.35)' : '1px solid rgba(79,70,229,0.25)',
            borderRadius: '24px',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            padding: '24px', textAlign: 'center', gap: '12px'
          }}>
            <IconBadge icon={LockSimple} tone="indigo" size="lg" />
            <div>
              <h3 style={{ color: isDark ? '#fff' : '#0f172a', fontWeight: 900, fontSize: '15px', margin: '0 0 4px' }}>Unlock 7-Day Progress Charts</h3>
              <p style={{ color: mutedColor, fontSize: '12px', maxWidth: '320px', margin: 0 }}>
                See your daily focus vs. break time, mood history, active hours, and top activities on <strong>Pro ($4.99/mo)</strong>.
              </p>
            </div>
            <button type="button" onClick={onUpgradeClick} style={{
              padding: '10px 24px', borderRadius: '12px', cursor: 'pointer', border: 'none',
              background: 'linear-gradient(135deg, #6366f1, #0891b2)', color: '#fff',
              fontWeight: 800, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px',
              boxShadow: '0 0 24px rgba(99,102,241,0.35)'
            }}>
              <Crown size={15} weight="duotone" /> Unlock with Pro
            </button>
          </div>
        )}

        <div style={{ filter: isLocked ? 'blur(4px)' : 'none', pointerEvents: isLocked ? 'none' : 'auto', opacity: isLocked ? 0.5 : 1 }}>

          {/* Empty state for new users */}
          {weeklyFocusMins === 0 && breaksCompleted === 0 && activityLogs.length === 0 && (
            <div
              style={{
                ...card,
                marginBottom: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                background: isDark ? 'rgba(99,102,241,0.12)' : 'rgba(99,102,241,0.06)',
                border: '1px solid rgba(99,102,241,0.25)',
              }}
            >
              <IconBadge icon={ChartBar} tone="indigo" size="md" />
              <div>
                <div style={{ fontSize: '12px', fontWeight: 800, color: isDark ? '#fff' : '#0f172a' }}>
                  Welcome to My Stats
                </div>
                <div style={{ fontSize: '11px', color: mutedColor, marginTop: '2px' }}>
                  Finish your first focus session, drink water, or take a break to see your 7-day charts fill up.
                </div>
              </div>
            </div>
          )}

          {/* 1. 4 KPI CARDS */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-3">
            {[
              {
                icon: <IconBadge icon={Timer} tone="indigo" size="xs" />,
                label: 'Focus Today',
                value: todayFocusDisplay,
                badge: weeklyFocusLabel,
                badgeColor: isDark ? '#818cf8' : '#4f46e5',
              },
              {
                icon: <IconBadge icon={Coffee} tone="emerald" size="xs" />,
                label: 'Breaks Today',
                value: `${breaksCompleted}/${breaksTarget}`,
                badge: `${Math.min(100, Math.round((breaksCompleted / breaksTarget) * 100))}% today`,
                badgeColor: isDark ? '#34d399' : '#047857',
              },
              {
                icon: <IconBadge icon={Drop} tone="cyan" size="xs" />,
                label: 'Water Today',
                value: `${Math.floor(waterIntakeMl / 250)}/${Math.round(waterTargetMl / 250)} glasses`,
                badge: waterIntakeMl >= waterTargetMl ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                    <CheckCircle size={11} weight="duotone" /> Goal
                  </span>
                ) : (
                  `${Math.round((waterIntakeMl / waterTargetMl) * 100)}%`
                ),
                badgeColor: isDark ? '#22d3ee' : '#0e7490',
              },
              {
                icon: <IconBadge icon={Flame} tone="amber" size="xs" />,
                label: 'Day Streak',
                value: `${streakDays} ${streakDays === 1 ? 'day' : 'days'}`,
                badge: streakDays > 0 ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                    <Flame size={11} weight="duotone" /> Active
                  </span>
                ) : (
                  'Start today'
                ),
                badgeColor: isDark ? '#fbbf24' : '#b45309',
              },
            ].map((kpi, i) => (
              <div key={i} style={{ ...card, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  {kpi.icon}
                  <span style={{ fontSize: '9px', fontWeight: 800, color: kpi.badgeColor }}>{kpi.badge}</span>
                </div>
                <div style={{ fontSize: '18px', fontWeight: 900, fontFamily: 'monospace', color: isDark ? '#fff' : '#0f172a', lineHeight: 1 }}>
                  {kpi.value}
                </div>
                <div style={{ fontSize: '9px', fontWeight: 600, color: mutedColor }}>{kpi.label}</div>
              </div>
            ))}
          </div>

          {/* 2. FOCUS VS BREAK BAR CHART & 3. MOOD TREND */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px', marginBottom: '12px' }}>
            {/* Focus vs Break Bar Chart */}
            <div style={{ ...card, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '230px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' }}>
                  <div>
                    <div style={sectionLabelStyle}>Daily Breakdown</div>
                    <div style={{ fontSize: '12px', fontWeight: 800, color: isDark ? '#fff' : '#0f172a' }}>
                      Focus vs Break Time
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <span style={{ fontSize: '9px', color: isDark ? '#818cf8' : '#4f46e5', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: '#6366f1', display: 'inline-block' }} /> Focus
                    </span>
                    <span style={{ fontSize: '9px', color: isDark ? '#22d3ee' : '#0891b2', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: isDark ? '#22d3ee' : '#0891b2', display: 'inline-block' }} /> Break
                    </span>
                  </div>
                </div>
                <StackedBarChart
                  data={weeklyData}
                  selectedDateKey={selectedDay.dateKey}
                  onSelect={(d) => setSelectedDateKey(d.dateKey)}
                  isDark={isDark}
                />
              </div>
              <div style={{ fontSize: '10px', color: mutedColor, marginTop: '6px', fontWeight: 600 }}>
                Selected:{' '}
                <span style={{ color: isDark ? '#818cf8' : '#4f46e5' }}>
                  {selectedDay.fullDay} — {selectedDay.focusMins}m focus, {selectedDay.breaksCompleted} {selectedDay.breaksCompleted === 1 ? 'break' : 'breaks'}
                </span>
              </div>
            </div>

            {/* Mood Trend */}
            <div style={{ ...card, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '230px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                  <div>
                    <div style={sectionLabelStyle}>Mood History</div>
                    <div style={{ fontSize: '12px', fontWeight: 800, color: isDark ? '#fff' : '#0f172a' }}>
                      How You Felt This Week
                    </div>
                    <p style={{ fontSize: '10px', color: mutedColor, margin: '2px 0 0' }}>
                      Shows your daily mood check-ins (1 = Low to 5 = Great)
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                    {[
                      { Icon: SmileyXEyes, color: '#f43f5e', bg: 'rgba(244,63,94,0.14)', label: 'Very Low (1)' },
                      { Icon: SmileySad, color: '#f59e0b', bg: 'rgba(245,158,11,0.14)', label: 'Low (2)' },
                      { Icon: SmileyMeh, color: '#22d3ee', bg: 'rgba(34,211,238,0.14)', label: 'Okay (3)' },
                      { Icon: Smiley, color: '#10b981', bg: 'rgba(16,185,129,0.14)', label: 'Good (4)' },
                      { Icon: SmileyWink, color: '#a78bfa', bg: 'rgba(167,139,250,0.14)', label: 'Great (5)' },
                    ].map(({ Icon, color, bg, label }, i) => (
                      <span
                        key={i}
                        title={label}
                        style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '8px',
                          background: bg,
                          border: `1px solid ${color}40`,
                          color,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Icon size={14} weight="duotone" />
                      </span>
                    ))}
                  </div>
                </div>
                <MoodChart data={weeklyData} isDark={isDark} />
              </div>
              <div style={{ fontSize: '10px', color: mutedColor, marginTop: '6px', fontWeight: 600 }}>
                {avgMoodScore !== null ? (
                  <>
                    Average mood ({loggedMoodDays.length}d logged):{' '}
                    <span style={{ color: isDark ? '#c084fc' : '#6d28d9' }}>
                      {moodScoreLabel(avgMoodScore)} ({avgMoodScore}/5)
                    </span>
                  </>
                ) : (
                  <>No moods logged this week yet — try Mood Check-in during breaks.</>
                )}
              </div>
            </div>
          </div>

          {/* 4. BEST FOCUS TIME CARD & 5. MOST COMPLETED ACTIVITIES */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
            {/* Best Focus Time */}
            <div style={{ ...card, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '230px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <div>
                    <div style={sectionLabelStyle}>Best Hours</div>
                    <div style={{ fontSize: '12px', fontWeight: 800, color: isDark ? '#fff' : '#0f172a' }}>
                      When You Are Most Active
                    </div>
                  </div>
                  <span style={{ fontSize: '10px', color: mutedColor, fontWeight: 600 }}>
                    {timeOfDayStats.total > 0 ? `${timeOfDayStats.total} activities` : 'No data yet'}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {[
                    { icon: <IconBadge icon={SunHorizon} tone="amber" size="xs" />, label: 'Morning', sub: formatTimeRange(8, 12), pct: timeOfDayStats.morningPct, color: isDark ? '#fbbf24' : '#b45309' },
                    { icon: <IconBadge icon={Sun} tone="indigo" size="xs" />, label: 'Afternoon', sub: formatTimeRange(13, 17), pct: timeOfDayStats.afternoonPct, color: isDark ? '#818cf8' : '#4f46e5' },
                    { icon: <IconBadge icon={MoonStars} tone="emerald" size="xs" />, label: 'Evening', sub: formatTimeRange(18, 21), pct: timeOfDayStats.eveningPct, color: isDark ? '#34d399' : '#047857' },
                  ].map(row => (
                    <div key={row.label}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 700, color: isDark ? '#e2e8f0' : '#1e293b' }}>
                          {row.icon} {row.label}
                          <span style={{ fontWeight: 500, color: mutedColor }}>({row.sub})</span>
                        </div>
                        <span style={{ fontSize: '11px', fontWeight: 800, color: row.color, fontFamily: 'monospace' }}>
                          {row.pct}% of activity
                        </span>
                      </div>
                      <div style={{ height: '7px', borderRadius: '99px', background: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.1)', overflow: 'hidden' }}>
                        <div style={{
                          height: '100%', width: `${row.pct}%`, borderRadius: '99px',
                          background: `linear-gradient(to right, ${row.color}, ${row.color}aa)`,
                          boxShadow: row.pct > 0 ? `0 0 8px ${row.color}50` : 'none',
                          transition: 'width 0.8s cubic-bezier(0.23, 1, 0.32, 1)'
                        }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ fontSize: '10px', color: mutedColor, marginTop: '10px', fontWeight: 600 }}>
                {timeOfDayStats.peakLabel ? (
                  <>
                    Most active time:{' '}
                    <span style={{ color: isDark ? '#fbbf24' : '#b45309' }}>{timeOfDayStats.peakLabel}</span>
                  </>
                ) : (
                  <>Finish a few focus sessions or breaks to see your most active hours.</>
                )}
              </div>
            </div>

            {/* Most Completed Activities */}
            <div style={{ ...card, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '230px' }}>
              <MostHelpfulActivities
                logs={activityLogs}
                isDark={isDark}
                cardStyle={{ padding: 0, background: 'transparent', border: 'none', boxShadow: 'none' }}
                sectionLabelStyle={sectionLabelStyle}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
