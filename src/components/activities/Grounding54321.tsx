import { useState, useEffect, useRef } from 'react';
import { CheckCircle, Play, Pause, ArrowCounterClockwise } from '@phosphor-icons/react';
import { IconBadge, FilledIcon } from '../ui/IconBadge';

type AppTheme = 'dark' | 'light';

interface Props {
  onComplete: (activityId: string) => void;
  theme: AppTheme;
}

interface Step {
  number: number;
  sense: string;
  prompt: string;
  icon: React.ReactNode;
  color: string;
}

const STEP_DURATION = 30; // seconds

const steps: Step[] = [
  {
    number: 1,
    sense: 'SEE',
    prompt: 'Look around and name 5 things you can see right now.',
    icon: <FilledIcon name="eyes" tone="sky" size={48} />,
    color: 'var(--accent)',
  },
  {
    number: 2,
    sense: 'HEAR',
    prompt: 'Pause and notice 4 things you can hear around you.',
    icon: <FilledIcon name="music" tone="violet" size={48} />,
    color: 'var(--success)',
  },
  {
    number: 3,
    sense: 'TOUCH',
    prompt: 'Reach out and touch 3 things near you — notice how they feel.',
    icon: <FilledIcon name="palm" tone="amber" size={48} />,
    color: 'var(--warning)',
  },
  {
    number: 4,
    sense: 'SMELL',
    prompt: 'Take a slow breath and notice 2 things you can smell.',
    icon: <FilledIcon name="leaves-one" tone="teal" size={48} />,
    color: 'var(--accent)',
  },
  {
    number: 5,
    sense: 'TASTE',
    prompt: 'Focus quietly for a moment — notice 1 thing you can taste.',
    icon: <FilledIcon name="tea-drink" tone="emerald" size={48} />,
    color: 'var(--success)',
  },
];

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function Grounding54321({ onComplete }: Props) {
  const [currentStep, setCurrentStep] = useState(0);
  const [timeLeft, setTimeLeft] = useState(STEP_DURATION);
  const [completed, setCompleted] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [isRunning, setIsRunning] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (advanceTimeoutRef.current) {
      clearTimeout(advanceTimeoutRef.current);
      advanceTimeoutRef.current = null;
    }
  };

  const advanceStep = () => {
    clearTimer();
    if (currentStep < steps.length - 1) {
      setCurrentStep((s) => s + 1);
      setTimeLeft(STEP_DURATION);
    } else {
      setCompleted(true);
    }
  };

  useEffect(() => {
    if (completed || !isRunning) return;

    intervalRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearTimer();
          advanceTimeoutRef.current = setTimeout(() => advanceStep(), 300);
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => clearTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep, completed, isRunning]);

  if (completed) {
    return (
      <div className="flex flex-col items-center justify-center gap-6 py-10 px-6 text-center">
        <IconBadge name="check-one" tone="emerald" size="xl" />
        <div>
          <h2 className="text-2xl font-bold" style={{ color: 'var(--text)' }}>
            Feeling Calm Again
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Great job! You finished all 5 steps and slowed down your thoughts.
          </p>
        </div>
        <div className="flex gap-2 mt-2">
          {steps.map((_, i) => (
            <div
              key={i}
              className="w-2 h-2 rounded-full"
              style={{ background: 'var(--success)' }}
            />
          ))}
        </div>
        <button
          onClick={() => {
            if (!claimed) {
              setClaimed(true);
              onComplete('grounding-54321');
            }
          }}
          disabled={claimed}
          className="mt-2 inline-flex items-center gap-1.5 px-8 py-3 rounded-xl font-semibold text-sm transition-all"
          style={{
            background: claimed ? 'var(--surface-2)' : 'var(--accent)',
            color: claimed ? 'var(--success)' : 'var(--accent-contrast)',
            border: claimed ? '1px solid var(--success)' : 'none',
            cursor: claimed ? 'not-allowed' : 'pointer',
          }}
        >
          {claimed && <CheckCircle size={16} weight="duotone" />}
          {claimed ? 'Claimed' : 'Claim +30 pts'}
        </button>
      </div>
    );
  }

  const step = steps[currentStep];
  const progress = timeLeft / STEP_DURATION;
  const dashOffset = CIRCUMFERENCE * (1 - progress);

  return (
    <div className="flex flex-col items-center gap-6 px-6 py-8 select-none">
      {/* Progress Pills */}
      <div className="flex gap-2">
        {steps.map((_, i) => (
          <div
            key={i}
            className="h-2 rounded-full transition-all duration-300"
            style={{
              width: i === currentStep ? '2rem' : '0.5rem',
              background: i <= currentStep ? 'var(--accent)' : 'var(--border)',
            }}
          />
        ))}
      </div>

      {/* Step label */}
      <p className="text-xs font-semibold tracking-widest uppercase" style={{ color: 'var(--text-muted)' }}>
        Step {currentStep + 1} of {steps.length}
      </p>

      {/* Circular countdown with icon */}
      <div className="relative flex items-center justify-center" style={{ width: 140, height: 140 }}>
        <svg
          width={140}
          height={140}
          className="absolute top-0 left-0"
          style={{ transform: 'rotate(-90deg)' }}
        >
          {/* Track */}
          <circle
            cx={70}
            cy={70}
            r={RADIUS}
            fill="none"
            strokeWidth={6}
            style={{ stroke: 'var(--border)' }}
          />
          {/* Progress arc */}
          <circle
            cx={70}
            cy={70}
            r={RADIUS}
            fill="none"
            strokeWidth={6}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            style={{
              stroke: step.color,
              transition: 'stroke-dashoffset 0.9s linear',
            }}
          />
        </svg>

        {/* Icon + timer */}
        <div className="flex flex-col items-center gap-1 z-10" style={{ color: step.color }}>
          {step.icon}
          <span className="text-xs font-mono font-semibold" style={{ color: 'var(--text-muted)' }}>
            {String(timeLeft).padStart(2, '0')}s
          </span>
        </div>
      </div>

      {/* Sense badge */}
      <div
        className="px-4 py-1 rounded-full text-xs font-bold tracking-widest uppercase"
        style={{
          background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
          color: 'var(--accent)',
          border: '1px solid color-mix(in srgb, var(--accent) 30%, transparent)',
        }}
      >
        {step.sense}
      </div>

      {/* Prompt */}
      <p
        className="text-center text-base leading-relaxed max-w-xs"
        style={{ color: 'var(--text)' }}
      >
        {step.prompt}
      </p>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
        <button
          type="button"
          onClick={() => setIsRunning((r) => !r)}
          className="px-4 py-2.5 rounded-xl font-semibold text-xs border border-[var(--border)] glass-pill text-[var(--text)] hover:bg-[var(--surface-2)] flex items-center gap-1.5 cursor-pointer transition-all"
        >
          {isRunning ? <Pause size={14} weight="fill" /> : <Play size={14} weight="fill" />}
          <span>{isRunning ? 'Pause' : 'Resume'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            clearTimer();
            setCurrentStep(0);
            setTimeLeft(STEP_DURATION);
            setIsRunning(true);
          }}
          className="px-3.5 py-2.5 rounded-xl font-semibold text-xs border border-[var(--border)] glass-pill text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] flex items-center gap-1.5 cursor-pointer transition-all"
        >
          <ArrowCounterClockwise size={14} weight="bold" />
          <span>Reset</span>
        </button>
        <button
          type="button"
          onClick={advanceStep}
          className="px-6 py-2.5 rounded-xl font-semibold text-xs cursor-pointer transition-opacity hover:opacity-90 active:opacity-75"
          style={{
            background: 'var(--accent)',
            color: 'var(--accent-contrast)',
          }}
        >
          {currentStep < steps.length - 1 ? 'Next Step →' : 'Finish'}
        </button>
      </div>
    </div>
  );
}
