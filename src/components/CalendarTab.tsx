import React, { useState, useEffect, useRef, useCallback } from 'react';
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
  AlarmClock,
} from 'lucide-react';
import { AppTheme } from '../types';

// ─── Types ───────────────────────────────────────────────────────────────────

interface DayNote {
  id: string;
  text: string;
  createdAt: string; // ISO timestamp
  color: NoteColor;
}

type NoteColor = 'purple' | 'cyan' | 'amber' | 'rose' | 'emerald';

const NOTE_COLORS: { id: NoteColor; label: string; bg: string; border: string; text: string; swatch: string }[] = [
  { id: 'purple', label: 'Purple', bg: 'bg-purple-500/15 dark:bg-purple-500/20', border: 'border-purple-500/40 dark:border-purple-500/50', text: 'text-purple-950 dark:text-purple-200', swatch: 'bg-purple-500' },
  { id: 'cyan',   label: 'Cyan',   bg: 'bg-cyan-500/15 dark:bg-cyan-500/20',     border: 'border-cyan-500/40 dark:border-cyan-500/50',     text: 'text-cyan-950 dark:text-cyan-200',     swatch: 'bg-cyan-500'   },
  { id: 'amber',  label: 'Amber',  bg: 'bg-amber-500/15 dark:bg-amber-500/20',   border: 'border-amber-500/45 dark:border-amber-500/50',   text: 'text-amber-950 dark:text-amber-200',   swatch: 'bg-amber-500'  },
  { id: 'rose',   label: 'Rose',   bg: 'bg-rose-500/15 dark:bg-rose-500/20',     border: 'border-rose-500/40 dark:border-rose-500/50',     text: 'text-rose-950 dark:text-rose-200',     swatch: 'bg-rose-500'   },
  { id: 'emerald',label: 'Emerald',bg: 'bg-emerald-500/15 dark:bg-emerald-500/20',border: 'border-emerald-500/40 dark:border-emerald-500/50',text: 'text-emerald-950 dark:text-emerald-200',swatch: 'bg-emerald-500'},
];

const STORAGE_KEY = 'pausepulse_calendar_notes';
const CLOCK_OFFSET_KEY = 'pausepulse_calendar_clock_offset_ms';

function loadClockOffset(): number | null {
  try {
    const raw = localStorage.getItem(CLOCK_OFFSET_KEY);
    if (raw === null) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function saveClockOffset(offsetMs: number | null) {
  try {
    if (offsetMs === null) {
      localStorage.removeItem(CLOCK_OFFSET_KEY);
    } else {
      localStorage.setItem(CLOCK_OFFSET_KEY, String(offsetMs));
    }
  } catch {}
}

function toDatetimeLocalValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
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

function formatTime12(d: Date) {
  const h = d.getHours();
  const m = d.getMinutes();
  const s = d.getSeconds();
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hh = h % 12 || 12;
  return `${String(hh).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} ${ampm}`;
}

function formatDate(d: Date) {
  return d.toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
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
  // ── Live clock with persistent, still-ticking manual offset override ────────
  const [manualOffsetMs, setManualOffsetMs] = useState<number | null>(() => loadClockOffset());
  const isManualMode = manualOffsetMs !== null;
  const [now, setNow] = useState<Date>(() => {
    const off = loadClockOffset();
    return off !== null ? new Date(Date.now() + off) : new Date();
  });

  const [manualInput, setManualInput] = useState<string>(() => {
    const off = loadClockOffset();
    return off !== null ? toDatetimeLocalValue(new Date(Date.now() + off)) : '';
  });
  const [manualError, setManualError] = useState('');

  // Always tick every second — in auto mode uses system clock; in manual mode ticks from manual offset
  useEffect(() => {
    const tick = () => {
      setNow(manualOffsetMs !== null ? new Date(Date.now() + manualOffsetMs) : new Date());
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [manualOffsetMs]);

  // ── Calendar navigation & full selected date (prevents invalid dates like Feb 31) ─
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<{ year: number; month: number; day: number }>({
    year: now.getFullYear(),
    month: now.getMonth(),
    day: now.getDate(),
  });

  const handleManualSet = () => {
    if (!manualInput) {
      setManualError('Please choose a date and time first.');
      return;
    }
    const parsed = new Date(manualInput);
    if (isNaN(parsed.getTime())) {
      setManualError('Invalid date/time format.');
      return;
    }
    const offset = parsed.getTime() - Date.now();
    setManualOffsetMs(offset);
    saveClockOffset(offset);
    setNow(parsed);
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
    setSelectedDate({ year: parsed.getFullYear(), month: parsed.getMonth(), day: parsed.getDate() });
    setManualError('');
  };

  const handleResumeAuto = () => {
    const realNow = new Date();
    setManualOffsetMs(null);
    saveClockOffset(null);
    setNow(realNow);
    setViewYear(realNow.getFullYear());
    setViewMonth(realNow.getMonth());
    setSelectedDate({ year: realNow.getFullYear(), month: realNow.getMonth(), day: realNow.getDate() });
    setManualInput('');
    setManualError('');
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
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate({ year: now.getFullYear(), month: now.getMonth(), day: now.getDate() });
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
    day === now.getDate() && viewMonth === now.getMonth() && viewYear === now.getFullYear();

  return (
    <div className="relative z-10 w-full max-w-5xl mx-auto space-y-4">
      {/* ── Header: Live Clock ──────────────────────────────────────────── */}
      <div className="glass-panel rounded-3xl border border-[var(--border)] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[var(--accent)]/15 border border-[var(--accent)]/30 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5 text-[var(--accent)]" />
          </div>
          <div>
            <div className="text-xl font-black font-mono tracking-tight text-[var(--text)]">
              {formatTime12(now)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
              {formatDate(now)}
              {isManualMode && (
                <span className="ml-2 text-amber-600 dark:text-amber-400 font-bold uppercase tracking-wider text-[9px]">
                  ● Manual Override
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Manual date/time setter */}
        <div className="flex items-center gap-2 flex-wrap">
          {isManualMode ? (
            <button
              type="button"
              onClick={handleResumeAuto}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-xs font-bold hover:bg-emerald-500/25 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Resume Auto
            </button>
          ) : null}
          <div className="flex items-center gap-1.5">
            <AlarmClock className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            <input
              type="datetime-local"
              aria-label="Set manual date and time"
              value={manualInput}
              onChange={e => { setManualInput(e.target.value); setManualError(''); }}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] text-xs font-mono focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
            <button
              type="button"
              onClick={handleManualSet}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold transition-all cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Set
            </button>
          </div>
          {manualError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium w-full">{manualError}</p>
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
                Click <strong>Add Note</strong> to journal your thoughts, tasks, or wellness check-ins.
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
                            {new Date(note.createdAt).toLocaleString('en-US', {
                              month: 'short', day: 'numeric',
                              hour: '2-digit', minute: '2-digit',
                            })}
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
