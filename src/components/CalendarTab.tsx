import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  CalendarDays,
  Pencil,
  Trash2,
  Plus,
  Check,
  X,
  Save,
  RotateCcw,
  Globe,
} from 'lucide-react';
import { AppTheme } from '../types';
import {
  COUNTRY_TIMEZONES,
  getUtcOffsetLabel,
  getSystemTimeZone,
} from '../config/timeZones';

// ─── Types ───────────────────────────────────────────────────────────────────

interface DayNote {
  id: string;
  text: string;
  createdAt: string; // ISO timestamp
  color: NoteColor;
}

type NoteColor = 'purple' | 'cyan' | 'amber' | 'rose' | 'emerald';

interface SavedTimeZonePref {
  countryCode: string; // 'AUTO' or ISO code from COUNTRY_TIMEZONES
  timeZone: string;    // IANA zone (ignored when countryCode === 'AUTO')
}

const NOTE_COLORS: { id: NoteColor; label: string; bg: string; border: string; text: string; swatch: string }[] = [
  { id: 'purple', label: 'Purple', bg: 'bg-purple-500/15 dark:bg-purple-500/20', border: 'border-purple-500/40 dark:border-purple-500/50', text: 'text-purple-950 dark:text-purple-200', swatch: 'bg-purple-500' },
  { id: 'cyan',   label: 'Cyan',   bg: 'bg-cyan-500/15 dark:bg-cyan-500/20',     border: 'border-cyan-500/40 dark:border-cyan-500/50',     text: 'text-cyan-950 dark:text-cyan-200',     swatch: 'bg-cyan-500'   },
  { id: 'amber',  label: 'Amber',  bg: 'bg-amber-500/15 dark:bg-amber-500/20',   border: 'border-amber-500/45 dark:border-amber-500/50',   text: 'text-amber-950 dark:text-amber-200',   swatch: 'bg-amber-500'  },
  { id: 'rose',   label: 'Rose',   bg: 'bg-rose-500/15 dark:bg-rose-500/20',     border: 'border-rose-500/40 dark:border-rose-500/50',     text: 'text-rose-950 dark:text-rose-200',     swatch: 'bg-rose-500'   },
  { id: 'emerald',label: 'Emerald',bg: 'bg-emerald-500/15 dark:bg-emerald-500/20',border: 'border-emerald-500/40 dark:border-emerald-500/50',text: 'text-emerald-950 dark:text-emerald-200',swatch: 'bg-emerald-500'},
];

const STORAGE_KEY = 'pausepulse_calendar_notes';
const TIMEZONE_PREF_KEY = 'pausepulse_calendar_timezone_v1';

function loadTimeZonePref(): SavedTimeZonePref {
  try {
    const raw = localStorage.getItem(TIMEZONE_PREF_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedTimeZonePref;
      if (parsed && typeof parsed.countryCode === 'string') {
        if (parsed.countryCode === 'AUTO') {
          return { countryCode: 'AUTO', timeZone: getSystemTimeZone() };
        }
        const country = COUNTRY_TIMEZONES.find(c => c.code === parsed.countryCode);
        if (country) {
          const validZone = country.zones.find(z => z.iana === parsed.timeZone) || country.zones[0];
          return { countryCode: country.code, timeZone: validZone.iana };
        }
      }
    }
  } catch {}
  return { countryCode: 'AUTO', timeZone: getSystemTimeZone() };
}

function saveTimeZonePref(pref: SavedTimeZonePref) {
  try {
    localStorage.setItem(TIMEZONE_PREF_KEY, JSON.stringify(pref));
  } catch {}
}

function loadNotes(): Record<string, DayNote[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveNotes(notes: Record<string, DayNote[]>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch {}
}

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

interface ZonedDateInfo {
  year: number;
  month: number; // 0-indexed (0..11)
  day: number;
  timeString: string;
  dateString: string;
}

function getZonedDateInfo(date: Date, timeZone: string): ZonedDateInfo {
  try {
    const numParts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(date);

    const year = Number(numParts.find(p => p.type === 'year')?.value) || date.getFullYear();
    const month = (Number(numParts.find(p => p.type === 'month')?.value) || date.getMonth() + 1) - 1;
    const day = Number(numParts.find(p => p.type === 'day')?.value) || date.getDate();

    const timeString = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(date);

    const dateString = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);

    return { year, month, day, timeString, dateString };
  } catch {
    return {
      year: date.getFullYear(),
      month: date.getMonth(),
      day: date.getDate(),
      timeString: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }),
      dateString: date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    };
  }
}

function formatNoteTimestamp(iso: string, timeZone: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return d.toLocaleString('en-US', {
      timeZone,
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}

function getFriendlyZoneName(iana: string): string {
  const parts = iana.split('/');
  const city = parts[parts.length - 1] || iana;
  return city.replace(/_/g, ' ');
}

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];
const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

// ─── CalendarTab component ────────────────────────────────────────────────────

interface CalendarTabProps {
  theme?: AppTheme;
}

export const CalendarTab: React.FC<CalendarTabProps> = () => {
  // ── Country & Time Zone selection (persisted, live-ticking clock) ──────────
  const [tzPref, setTzPref] = useState<SavedTimeZonePref>(() => loadTimeZonePref());
  const [now, setNow] = useState<Date>(() => new Date());

  const systemTimeZone = useMemo(() => getSystemTimeZone(), []);
  const isAutoMode = tzPref.countryCode === 'AUTO';
  const activeTimeZone = isAutoMode ? systemTimeZone : tzPref.timeZone;

  const selectedCountry = useMemo(
    () => COUNTRY_TIMEZONES.find(c => c.code === tzPref.countryCode) || null,
    [tzPref.countryCode]
  );

  // Tick every second using real UTC clock; Intl renders it in the chosen time zone
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const zonedNow = useMemo(() => getZonedDateInfo(now, activeTimeZone), [now, activeTimeZone]);
  const minuteBucket = Math.floor(now.getTime() / 60000);
  const activeOffsetLabel = useMemo(
    () => getUtcOffsetLabel(new Date(minuteBucket * 60000), activeTimeZone),
    [minuteBucket, activeTimeZone]
  );
  const selectedCountryZoneOffsets = useMemo(() => {
    if (!selectedCountry) return {} as Record<string, string>;
    const refDate = new Date(minuteBucket * 60000);
    const map: Record<string, string> = {};
    for (const z of selectedCountry.zones) {
      map[z.iana] = getUtcOffsetLabel(refDate, z.iana);
    }
    return map;
  }, [selectedCountry, minuteBucket]);

  // ── Calendar navigation & full selected date ────────────────────────────────
  const [viewYear, setViewYear] = useState(zonedNow.year);
  const [viewMonth, setViewMonth] = useState(zonedNow.month);
  const [selectedDate, setSelectedDate] = useState<{ year: number; month: number; day: number }>({
    year: zonedNow.year,
    month: zonedNow.month,
    day: zonedNow.day,
  });

  const syncCalendarToZone = (timeZone: string) => {
    const info = getZonedDateInfo(new Date(), timeZone);
    setViewYear(info.year);
    setViewMonth(info.month);
    setSelectedDate({ year: info.year, month: info.month, day: info.day });
  };

  const handleCountryChange = (countryCode: string) => {
    if (countryCode === 'AUTO') {
      const next: SavedTimeZonePref = { countryCode: 'AUTO', timeZone: systemTimeZone };
      setTzPref(next);
      saveTimeZonePref(next);
      syncCalendarToZone(systemTimeZone);
      return;
    }

    const country = COUNTRY_TIMEZONES.find(c => c.code === countryCode);
    if (!country) return;
    const defaultZone = country.zones[0].iana;
    const next: SavedTimeZonePref = { countryCode: country.code, timeZone: defaultZone };
    setTzPref(next);
    saveTimeZonePref(next);
    syncCalendarToZone(defaultZone);
  };

  const handleTimeZoneChange = (ianaZone: string) => {
    if (isAutoMode) return;
    const next: SavedTimeZonePref = { countryCode: tzPref.countryCode, timeZone: ianaZone };
    setTzPref(next);
    saveTimeZonePref(next);
    syncCalendarToZone(ianaZone);
  };

  const handleResetAuto = () => {
    handleCountryChange('AUTO');
  };

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  };
  const goToday = () => {
    setViewYear(zonedNow.year);
    setViewMonth(zonedNow.month);
    setSelectedDate({ year: zonedNow.year, month: zonedNow.month, day: zonedNow.day });
  };

  // ── Calendar grid ───────────────────────────────────────────────────────────
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  // ── Notes ───────────────────────────────────────────────────────────────────
  const [allNotes, setAllNotes] = useState<Record<string, DayNote[]>>(loadNotes);

  const persistNotes = useCallback((updated: Record<string, DayNote[]>) => {
    setAllNotes(updated);
    saveNotes(updated);
  }, []);

  const selectedKey = dateKey(selectedDate.year, selectedDate.month, selectedDate.day);
  const selectedNotes = allNotes[selectedKey] || [];

  // ── New note form ────────────────────────────────────────────────────────────
  const [noteText, setNoteText] = useState('');
  const [noteColor, setNoteColor] = useState<NoteColor>('purple');
  const [isAddingNote, setIsAddingNote] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleAddNote = () => {
    if (!noteText.trim()) return;
    const note: DayNote = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text: noteText.trim(),
      createdAt: new Date().toISOString(),
      color: noteColor,
    };
    const updated = {
      ...allNotes,
      [selectedKey]: [...selectedNotes, note],
    };
    persistNotes(updated);
    setNoteText('');
    setIsAddingNote(false);
  };

  const handleDeleteNote = (id: string) => {
    const updated = {
      ...allNotes,
      [selectedKey]: selectedNotes.filter(n => n.id !== id),
    };
    persistNotes(updated);
  };

  // ── Edit note ────────────────────────────────────────────────────────────────
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  const startEdit = (note: DayNote) => {
    setEditingId(note.id);
    setEditText(note.text);
  };

  const saveEdit = () => {
    if (!editingId || !editText.trim()) return;
    const updated = {
      ...allNotes,
      [selectedKey]: selectedNotes.map(n =>
        n.id === editingId ? { ...n, text: editText.trim() } : n
      ),
    };
    persistNotes(updated);
    setEditingId(null);
    setEditText('');
  };

  // Helper: days with notes in current view
  const daysWithNotes = new Set(
    Object.keys(allNotes)
      .filter(k => {
        const [y, m] = k.split('-').map(Number);
        return y === viewYear && m === viewMonth + 1 && (allNotes[k]?.length || 0) > 0;
      })
      .map(k => parseInt(k.split('-')[2], 10))
  );

  const isToday = (day: number) =>
    day === zonedNow.day && viewMonth === zonedNow.month && viewYear === zonedNow.year;

  return (
    <div className="relative z-10 w-full max-w-5xl mx-auto space-y-4">
      {/* ── Header: Live Clock + Country & Time Zone Dropdowns ─────────── */}
      <div className="glass-panel rounded-3xl border border-[var(--border)] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[var(--accent)]/15 border border-[var(--accent)]/30 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5 text-[var(--accent)]" />
          </div>
          <div className="min-w-0">
            <div className="text-xl font-black font-mono tracking-tight text-[var(--text)] tabular-nums">
              {zonedNow.timeString}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{zonedNow.dateString}</span>
              <span className="text-[10px] font-bold text-[var(--accent)]">
                ● {isAutoMode ? `Auto (${activeOffsetLabel || systemTimeZone})` : `${selectedCountry?.name} (${activeOffsetLabel})`}
              </span>
            </div>
          </div>
        </div>

        {/* Country & Time Zone selectors */}
        <div className="flex items-end gap-2.5 flex-wrap">
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1 pl-0.5">
              <Globe className="w-3 h-3" />
              Country
            </span>
            <select
              aria-label="Select country"
              value={tzPref.countryCode}
              onChange={(e) => handleCountryChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] text-xs font-semibold focus:outline-none focus:border-[var(--accent)] cursor-pointer transition-colors min-w-[165px]"
            >
              <option value="AUTO">Auto (My Device)</option>
              {COUNTRY_TIMEZONES.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] pl-0.5">
              Time Zone
            </span>
            <select
              aria-label="Select time zone"
              value={activeTimeZone}
              disabled={isAutoMode}
              onChange={(e) => handleTimeZoneChange(e.target.value)}
              title={isAutoMode ? 'Choose a country first to change time zone' : 'Choose a time zone'}
              className={`px-2.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] text-xs font-semibold focus:outline-none focus:border-[var(--accent)] transition-colors min-w-[200px] max-w-[260px] ${
                isAutoMode ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              {isAutoMode || !selectedCountry ? (
                <option value={systemTimeZone}>
                  Auto — {getFriendlyZoneName(systemTimeZone)} {activeOffsetLabel ? `(${activeOffsetLabel})` : ''}
                </option>
              ) : (
                selectedCountry.zones.map((zone) => {
                  const offset = selectedCountryZoneOffsets[zone.iana] || '';
                  return (
                    <option key={zone.iana} value={zone.iana}>
                      {zone.label} {offset ? `(${offset})` : ''}
                    </option>
                  );
                })
              )}
            </select>
          </label>

          {!isAutoMode && (
            <button
              type="button"
              onClick={handleResetAuto}
              title="Switch back to automatic device time"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-xs font-bold hover:bg-emerald-500/25 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Auto
            </button>
          )}
        </div>
      </div>

      {/* ── Main 2-column layout ─────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row gap-4 items-start">

        {/* ── LEFT: Monthly Calendar ──────────────────────────────────── */}
        <div className="w-full md:w-[320px] lg:w-[360px] shrink-0 glass-panel rounded-3xl border border-[var(--border)] p-4 space-y-3">
          {/* Month Navigation */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              onClick={prevMonth}
              className="p-1.5 rounded-xl hover:bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="text-center">
              <div className="text-sm font-black text-[var(--text)] tracking-tight">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </div>
            </div>
            <button
              type="button"
              aria-label="Next month"
              onClick={nextMonth}
              className="p-1.5 rounded-xl hover:bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Today button */}
          <button
            type="button"
            onClick={goToday}
            className="w-full text-center py-1.5 rounded-xl border border-[var(--border)] text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)]/40 hover:bg-[var(--accent)]/5 transition-colors cursor-pointer"
          >
            Jump to Today
          </button>

          {/* Day headers */}
          <div className="grid grid-cols-7 gap-0.5">
            {DAY_NAMES.map(d => (
              <div key={d} className="text-center text-[10px] font-bold text-[var(--text-muted)] py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Day cells */}
          <div className="grid grid-cols-7 gap-0.5">
            {/* Empty cells before first day */}
            {Array.from({ length: firstDayOfWeek }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}

            {/* Actual days */}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
              const isSelected =
                day === selectedDate.day &&
                viewMonth === selectedDate.month &&
                viewYear === selectedDate.year;
              const isTodayDay = isToday(day);
              const hasNotes = daysWithNotes.has(day);

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDate({ year: viewYear, month: viewMonth, day })}
                  className={`relative flex flex-col items-center justify-center h-9 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-md scale-105'
                      : isTodayDay
                      ? 'border-2 border-[var(--accent)]/60 text-[var(--accent)] bg-[var(--accent)]/10'
                      : 'text-[var(--text)] hover:bg-[var(--surface-2)] hover:scale-105'
                  }`}
                >
                  {day}
                  {hasNotes && !isSelected && (
                    <span className="absolute bottom-1 w-1 h-1 rounded-full bg-[var(--accent)] opacity-85" />
                  )}
                  {hasNotes && isSelected && (
                    <span className="absolute bottom-1 w-1 h-1 rounded-full bg-[var(--accent-contrast)] opacity-85" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex items-center justify-between pt-1 border-t border-[var(--border)]/40">
            <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
              <span className="w-2 h-2 rounded-full bg-[var(--accent)]/70 inline-block" />
              Has notes
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
              <span className="inline-block w-4 h-4 rounded-lg border-2 border-[var(--accent)]/60 bg-[var(--accent)]/10" />
              Today
            </div>
          </div>
        </div>

        {/* ── RIGHT: Notes Panel ──────────────────────────────────────── */}
        <div className="w-full flex-1 min-w-0 space-y-3">
          {/* Panel Header */}
          <div className="glass-panel rounded-3xl border border-[var(--border)] p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[var(--accent)]/15 border border-[var(--accent)]/30 flex items-center justify-center shrink-0">
                  <CalendarDays className="w-4 h-4 text-[var(--accent)]" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black text-[var(--text)] truncate">
                    {MONTH_NAMES[selectedDate.month]} {selectedDate.day}, {selectedDate.year}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {selectedNotes.length === 0
                      ? 'No notes for this day'
                      : `${selectedNotes.length} note${selectedNotes.length > 1 ? 's' : ''}`}
                  </div>
                </div>
              </div>

              {!isAddingNote && (
                <button
                  type="button"
                  onClick={() => { setIsAddingNote(true); setTimeout(() => textareaRef.current?.focus(), 50); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold shadow-md shadow-purple-500/20 transition-all cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Note
                </button>
              )}
            </div>

            {/* Add Note Form */}
            {isAddingNote && (
              <div className="mt-3 space-y-3 border-t border-[var(--border)]/40 pt-3">
                <textarea
                  ref={textareaRef}
                  value={noteText}
                  onChange={e => setNoteText(e.target.value)}
                  placeholder="Write your note here…"
                  rows={3}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] text-xs font-medium placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none transition-colors"
                  onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleAddNote(); }}
                />

                {/* Color picker */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider">Color:</span>
                  {NOTE_COLORS.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      aria-label={`Note color ${c.label}`}
                      aria-pressed={noteColor === c.id}
                      onClick={() => setNoteColor(c.id)}
                      title={c.label}
                      className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${c.swatch} ${
                        noteColor === c.id
                          ? 'border-[var(--text)] ring-2 ring-[var(--accent)]/50 scale-125'
                          : 'border-white/40 opacity-75 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddNote}
                    disabled={!noteText.trim()}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-all"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save Note
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsAddingNote(false); setNoteText(''); }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    Cancel
                  </button>
                  <span className="text-[10px] text-[var(--text-muted)] ml-auto">Ctrl+Enter to save</span>
                </div>
              </div>
            )}
          </div>

          {/* Notes List */}
          {selectedNotes.length === 0 && !isAddingNote ? (
            <div className="glass-panel rounded-3xl border border-[var(--border)] p-8 text-center">
              <CalendarDays className="w-10 h-10 text-[var(--text-muted)]/40 mx-auto mb-3" />
              <p className="text-sm font-bold text-[var(--text-muted)]">No notes for this day</p>
              <p className="text-xs text-[var(--text-muted)]/70 mt-1">
                Click <strong>Add Note</strong> to write tasks, reminders, or daily notes.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {selectedNotes.map(note => {
                const colorDef = NOTE_COLORS.find(c => c.id === note.color) || NOTE_COLORS[0];
                const isEditing = editingId === note.id;

                return (
                  <div
                    key={note.id}
                    className={`glass-2 rounded-2xl border p-3.5 transition-all ${colorDef.border} ${colorDef.bg}`}
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <textarea
                          value={editText}
                          onChange={e => setEditText(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) saveEdit(); }}
                          rows={3}
                          autoFocus
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] text-xs font-medium focus:outline-none focus:border-[var(--accent)] resize-none transition-colors"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={saveEdit}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-bold cursor-pointer hover:opacity-90"
                          >
                            <Check className="w-3 h-3" />
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => { setEditingId(null); setEditText(''); }}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--border)] text-[var(--text-muted)] text-xs font-semibold cursor-pointer hover:bg-[var(--surface-2)]"
                          >
                            <X className="w-3 h-3" />
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs font-medium leading-relaxed whitespace-pre-wrap ${colorDef.text}`}>
                            {note.text}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)]/60 mt-1.5 font-mono">
                            {formatNoteTimestamp(note.createdAt, activeTimeZone)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEdit(note)}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--accent)]/10 transition-colors cursor-pointer"
                            title="Edit note"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(note.id)}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer"
                            title="Delete note"
                            aria-label="Delete note"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
