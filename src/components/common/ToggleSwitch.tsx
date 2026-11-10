import React from 'react';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
  label?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  id,
  label,
  disabled = false,
  size = 'md',
}) => {
  const isSm = size === 'sm';
  const widthClass = isSm ? 'w-8 h-4.5' : 'w-10 h-5.5';
  const thumbSize = isSm ? 'w-3.5 h-3.5' : 'w-4.5 h-4.5';
  const translateClass = isSm ? 'translate-x-3.5' : 'translate-x-4.5';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      id={id}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`relative inline-flex shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 ${widthClass} ${
        disabled ? 'opacity-50 cursor-not-allowed' : ''
      } ${
        checked
          ? 'bg-[var(--accent)]'
          : 'bg-slate-300 dark:bg-white/10 border border-slate-400/40 dark:border-white/10 hover:bg-slate-400/50 dark:hover:bg-white/15'
      }`}
      style={{
        boxShadow: checked ? 'inset 0 1px 1px rgba(0,0,0,0.15)' : 'none',
      }}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block rounded-full bg-white shadow-md border border-slate-300/60 dark:border-transparent transform transition-transform duration-200 ease-in-out ${thumbSize} ${
          checked ? `${translateClass} translate-x-1` : 'translate-x-0.5'
        }`}
      />
    </button>
  );
};
