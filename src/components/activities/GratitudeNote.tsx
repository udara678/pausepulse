import React, { useState } from 'react';
import { CheckCircle, Heart } from '@phosphor-icons/react';
import { AppTheme } from '../../types';
import { IconBadge } from '../ui/IconBadge';

interface GratitudeNoteProps {
  onComplete: (id: string) => void;
  theme: AppTheme;
}

export const GratitudeNote: React.FC<GratitudeNoteProps> = ({ onComplete }) => {
  const [thing1, setThing1] = useState('');
  const [thing2, setThing2] = useState('');
  const [thing3, setThing3] = useState('');
  const [claimed, setClaimed] = useState(false);

  const isValid1 = thing1.trim().length >= 5;
  const isValid2 = thing2.trim().length >= 5;
  const isValid3 = thing3.trim().length >= 5;
  const allValid = isValid1 && isValid2 && isValid3;

  const handleClaim = () => {
    if (!allValid || claimed) return;
    setClaimed(true);
    onComplete('gratitude-note');
  };

  return (
    <div className="p-6 max-w-md mx-auto text-center space-y-5">
      <div className="flex justify-center">
        <IconBadge icon={Heart} tone="rose" size="lg" />
      </div>

      <div>
        <h2 className="text-base font-black tracking-tight text-[var(--text)]">Three Good Things</h2>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          Take 2 minutes to write down three positive moments or people from today.
        </p>
      </div>

      <div className="space-y-3 text-left">
        <div>
          <label htmlFor="gratitude-1" className="text-xs font-semibold text-[var(--text)] mb-1 flex items-center justify-between">
            <span>1. Something that went well today</span>
            {isValid1 ? <CheckCircle size={15} weight="duotone" className="text-[var(--success)]" /> : <span className="text-[10px] text-[var(--text-muted)]">min 5 letters</span>}
          </label>
          <input
            id="gratitude-1"
            type="text"
            value={thing1}
            onChange={(e) => setThing1(e.target.value)}
            placeholder="e.g. Finished my morning tasks on time..."
            className="w-full px-3 py-2 rounded-xl border border-[var(--border)] glass-pill text-xs text-[var(--text)] placeholder:text-[var(--text-muted)]/60 outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div>
          <label htmlFor="gratitude-2" className="text-xs font-semibold text-[var(--text)] mb-1 flex items-center justify-between">
            <span>2. Someone who helped you today</span>
            {isValid2 ? <CheckCircle size={15} weight="duotone" className="text-[var(--success)]" /> : <span className="text-[10px] text-[var(--text-muted)]">min 5 letters</span>}
          </label>
          <input
            id="gratitude-2"
            type="text"
            value={thing2}
            onChange={(e) => setThing2(e.target.value)}
            placeholder="e.g. Sam for helping me with the report..."
            className="w-full px-3 py-2 rounded-xl border border-[var(--border)] glass-pill text-xs text-[var(--text)] placeholder:text-[var(--text-muted)]/60 outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div>
          <label htmlFor="gratitude-3" className="text-xs font-semibold text-[var(--text)] mb-1 flex items-center justify-between">
            <span>3. Something small that made you happy</span>
            {isValid3 ? <CheckCircle size={15} weight="duotone" className="text-[var(--success)]" /> : <span className="text-[10px] text-[var(--text-muted)]">min 5 letters</span>}
          </label>
          <input
            id="gratitude-3"
            type="text"
            value={thing3}
            onChange={(e) => setThing3(e.target.value)}
            placeholder="e.g. A warm cup of tea, sunny morning..."
            className="w-full px-3 py-2 rounded-xl border border-[var(--border)] glass-pill text-xs text-[var(--text)] placeholder:text-[var(--text-muted)]/60 outline-none focus:border-[var(--accent)]"
          />
        </div>
      </div>

      <button
        type="button"
        disabled={!allValid || claimed}
        onClick={handleClaim}
        className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all shadow-md inline-flex items-center justify-center gap-1.5 ${
          claimed
            ? 'glass-pill text-[var(--success)] border border-[var(--success)]/40 cursor-not-allowed'
            : allValid
            ? 'bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] shadow-purple-500/25 cursor-pointer active:scale-95'
            : 'glass-pill text-[var(--text-muted)] opacity-50 cursor-not-allowed'
        }`}
      >
        {claimed && <CheckCircle size={14} weight="duotone" />}
        {claimed ? 'Claimed' : 'Claim +30 pts'}
      </button>
    </div>
  );
};
