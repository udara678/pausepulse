import { useState, useEffect, useRef } from 'react';
import { CheckCircle, Trash, NotePencil } from '@phosphor-icons/react';
import { IconBadge } from '../ui/IconBadge';

type AppTheme = 'dark' | 'light';

interface Props {
  onComplete: (activityId: string) => void;
  theme: AppTheme;
}

const TOTAL_SECONDS = 120;
const DONE_ENABLE_AFTER_MS = 10_000; // 10s of accumulated typing time

export function BrainDump({ onComplete }: Props) {
  const [text, setText] = useState('');
  const [timeLeft, setTimeLeft] = useState(TOTAL_SECONDS);
  const [completed, setCompleted] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [savedWordCount, setSavedWordCount] = useState<number | null>(null);
  const [typingMs, setTypingMs] = useState(0); // milliseconds user has typed
  const [doneEnabled, setDoneEnabled] = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const typingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isTypingRef = useRef(false);
  const lastTypingCheck = useRef(Date.now());

  // Main countdown
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current!);
          setCompleted(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current!);
  }, []);

  // Track typing duration for Done button unlock
  useEffect(() => {
    typingRef.current = setInterval(() => {
      if (isTypingRef.current) {
        const now = Date.now();
        const delta = now - lastTypingCheck.current;
        setTypingMs((prev) => {
          const next = prev + delta;
          if (next >= DONE_ENABLE_AFTER_MS) setDoneEnabled(true);
          return next;
        });
      }
      lastTypingCheck.current = Date.now();
      isTypingRef.current = false;
    }, 500);
    return () => clearInterval(typingRef.current!);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    isTypingRef.current = true;
  };

  const handleDone = () => setCompleted(true);

  const handleClear = () => setText('');

  const handleClaimAndClear = () => {
    if (!claimed) {
      const currentWords = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
      setSavedWordCount(currentWords);
      setClaimed(true);
      setText('');
      onComplete('brain-dump');
    }
  };

  const wordCount = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
  const displayedWords = savedWordCount !== null ? savedWordCount : wordCount;
  const remainingUnlockSec = Math.max(0, Math.ceil((DONE_ENABLE_AFTER_MS - typingMs) / 1000));
  const progressPct = ((TOTAL_SECONDS - timeLeft) / TOTAL_SECONDS) * 100;
  const barWidth = Math.min(progressPct, 100);

  if (completed) {
    return (
      <div className="flex flex-col items-center justify-center gap-6 py-10 px-6 text-center">
        <IconBadge icon={CheckCircle} tone="emerald" size="xl" />
        <div>
          <h2 className="text-2xl font-bold" style={{ color: 'var(--text)' }}>
            Mind Cleared
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            You wrote{' '}
            <span className="font-semibold" style={{ color: 'var(--accent)' }}>
              {displayedWords} {displayedWords === 1 ? 'word' : 'words'}
            </span>{' '}
            — great release!
          </p>
        </div>
        <button
          onClick={handleClaimAndClear}
          disabled={claimed}
          className="inline-flex items-center gap-2 px-8 py-3 rounded-xl font-semibold text-sm transition-all"
          style={{
            background: claimed ? 'var(--surface-2)' : 'var(--accent)',
            color: claimed ? 'var(--success)' : 'var(--accent-contrast)',
            border: claimed ? '1px solid var(--success)' : 'none',
            cursor: claimed ? 'not-allowed' : 'pointer',
          }}
        >
          {claimed && <CheckCircle size={16} weight="duotone" />}
          {claimed ? 'Claimed' : 'Clear & Claim +30 pts'}
        </button>
      </div>
    );
  }

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  return (
    <div className="flex flex-col gap-4 px-4 py-5" style={{ minHeight: 360 }}>
      {/* Countdown bar */}
      <div className="flex flex-col gap-1">
        <div className="flex justify-between items-center">
          <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
            <NotePencil size={15} weight="duotone" style={{ color: 'var(--accent)' }} />
            Clear Your Mind
          </span>
          <span
            className="text-xs font-mono font-bold tabular-nums"
            style={{ color: timeLeft <= 10 ? 'var(--danger)' : 'var(--accent)' }}
          >
            {minutes}:{String(seconds).padStart(2, '0')}
          </span>
        </div>
        <div
          className="relative w-full rounded-full overflow-hidden"
          style={{ height: 6, background: 'var(--border)' }}
        >
          <div
            className="absolute left-0 top-0 h-full rounded-full"
            style={{
              width: `${barWidth}%`,
              background: timeLeft <= 10 ? 'var(--danger)' : 'var(--accent)',
              transition: 'width 0.9s linear, background 0.3s ease',
            }}
          />
        </div>
      </div>

      {/* Textarea */}
      <textarea
        value={text}
        onChange={handleChange}
        placeholder="Write anything on your mind — this note stays private and clears when you finish…"
        className="flex-1 w-full resize-none rounded-xl p-4 text-sm leading-relaxed outline-none focus:border-[var(--accent)] transition-colors"
        style={{
          minHeight: 220,
          background: 'var(--surface-2)',
          color: 'var(--text)',
          border: '1.5px solid var(--border)',
          caretColor: 'var(--accent)',
        }}
        autoFocus
      />

      {/* Word count + actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {wordCount} {wordCount === 1 ? 'word' : 'words'}
          {!doneEnabled && ` · keep typing (${remainingUnlockSec}s to unlock Done)`}
        </span>

        <div className="flex items-center gap-2">
          {/* Clear button */}
          <button
            type="button"
            onClick={handleClear}
            disabled={text.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-opacity hover:opacity-80 active:opacity-60 disabled:opacity-30 disabled:cursor-not-allowed"
            style={{
              background: 'var(--surface-2)',
              color: 'var(--text-muted)',
              border: '1px solid var(--border)',
            }}
            title="Clear text"
          >
            <Trash size={14} weight="duotone" />
            Clear
          </button>

          {/* Done button */}
          <button
            type="button"
            onClick={handleDone}
            disabled={!doneEnabled}
            className="px-5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-opacity hover:opacity-90 active:opacity-75 disabled:opacity-35 disabled:cursor-not-allowed"
            style={{
              background: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
            title={!doneEnabled ? 'Keep typing for a few more seconds…' : 'Mark as done'}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
