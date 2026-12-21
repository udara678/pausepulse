import React, { useState, useRef, useEffect } from 'react';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { FilledIcon, FilledIconName, IconTone } from './ui/FilledIcon';
import { UserPlan, ActiveNavTab } from '../types';

interface FuturisticSidebarProps {
  activeTab: ActiveNavTab;
  setActiveTab: (tab: ActiveNavTab) => void;
  isAnyRunning?: boolean;
  waterIntakeMl?: number;
  userPlan: UserPlan;
  points: number;
  levelInfo: { name: string; level: number; next: number; percent: number };
  levelUpToast?: string | null;
  isDark?: boolean;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  onToggleTheme: () => void;
  isHRAdmin: boolean;
}

export const FuturisticSidebar: React.FC<FuturisticSidebarProps> = ({
  activeTab,
  setActiveTab,
  userPlan,
  points,
  levelInfo,
  levelUpToast,
  isDark = true,
  isExpanded,
  onToggleExpanded,
  onToggleTheme,
  isHRAdmin,
}) => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Close profile dropdown on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsProfileOpen(false);
      }
    };
    if (isProfileOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isProfileOpen]);

  const navItems: {
    id: ActiveNavTab;
    label: string;
    icon: FilledIconName;
    tone: IconTone;
    isActive: boolean;
  }[] = [
    {
      id: 'HOME',
      label: 'Home',
      icon: 'home',
      tone: 'indigo',
      isActive: activeTab === 'HOME' || activeTab === 'TIMER',
    },
    {
      id: 'BREAKS',
      label: 'Breaks',
      icon: 'tea-drink',
      tone: 'amber',
      isActive: ['BREAKS', 'MOOD', 'BREATHING', 'GAMES'].includes(activeTab),
    },
    {
      id: 'CALENDAR',
      label: 'Calendar',
      icon: 'calendar-thirty-two',
      tone: 'violet',
      isActive: activeTab === 'CALENDAR',
    },
    {
      id: 'BACKGROUND_COLOR',
      label: 'Colors',
      icon: 'platte',
      tone: 'pink',
      isActive: activeTab === 'BACKGROUND_COLOR',
    },
    {
      id: 'ANALYTICS',
      label: 'My Stats',
      icon: 'chart-histogram-two',
      tone: 'cyan',
      isActive: activeTab === 'ANALYTICS',
    },
    {
      id: 'REWARDS',
      label: userPlan === 'team' ? 'Rewards' : 'Milestones',
      icon: userPlan === 'team' ? 'gift' : 'trophy',
      tone: userPlan === 'team' ? 'rose' : 'amber',
      isActive: activeTab === 'REWARDS' || activeTab === 'ACHIEVEMENTS',
    },
  ];

  const isSettingsActive = activeTab === 'SETTINGS';

  return (
    <div className="relative w-16 h-full flex-shrink-0 z-30">
      <aside
        className={`absolute top-0 left-0 bottom-0 z-30 flex flex-col justify-between h-full glass-1 bg-[var(--surface-solid)]/90 backdrop-blur-xl border-r border-[var(--border)] transition-[width] duration-200 ease-in-out select-none ${
          isExpanded ? 'w-[220px] shadow-2xl' : 'w-16 shadow-none'
        }`}
        aria-label="Sidebar Navigation"
      >
      {/* ── Top Section: Collapse Toggle & Main Navigation ── */}
      <div className="flex flex-col flex-1 min-h-0 overflow-y-auto overflow-x-visible p-2 space-y-1">
        {/* Toggle Collapse Button */}
        <div className={`flex items-center pb-2 mb-1 border-b border-[var(--border)] ${isExpanded ? 'justify-between px-2' : 'justify-center'}`}>
          {isExpanded && (
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Menu
            </span>
          )}
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-label={isExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--accent)]/10 focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none transition-colors cursor-pointer"
            title={isExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {isExpanded ? <CaretLeft size={16} weight="bold" /> : <CaretRight size={16} weight="bold" />}
          </button>
        </div>

        {/* Main Nav Items */}
        <nav className="space-y-1" aria-label="Main Navigation">
          {navItems.map((item) => {
            return (
              <div key={item.id} className="relative group">
                <button
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-label={item.label}
                  aria-current={item.isActive ? 'page' : undefined}
                  className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none ${
                    item.isActive
                      ? 'bg-gradient-to-br from-[var(--accent)]/20 to-[var(--accent)]/8 text-[var(--accent)] font-bold border border-[var(--accent)]/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                      : 'text-[var(--text-muted)] border border-transparent hover:text-[var(--text)] hover:bg-[var(--accent)]/10'
                  } ${!isExpanded ? 'justify-center px-0' : ''}`}
                >
                  {item.isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-[var(--accent)]"
                    />
                  )}
                  <FilledIcon
                    name={item.icon}
                    tone={item.tone}
                    size={21}
                    className={`transition-transform duration-150 ${item.isActive ? 'scale-105' : 'opacity-85 group-hover:opacity-100 group-hover:scale-105'}`}
                  />
                  {isExpanded && <span className="truncate">{item.label}</span>}
                </button>

                {/* Collapsed Tooltip */}
                {!isExpanded && (
                  <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-slate-900/95 dark:bg-slate-950/95 border border-[var(--border)] text-white text-[11px] font-medium shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150 z-50 whitespace-nowrap">
                    {item.label}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* ── Bottom Section: Settings & User Profile ── */}
      <div className="p-2 space-y-2 border-t border-[var(--border)]">
        {/* Settings Nav Item */}
        <div className="relative group">
          <button
            type="button"
            onClick={() => setActiveTab('SETTINGS')}
            aria-label="Settings"
            aria-current={isSettingsActive ? 'page' : undefined}
            className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none ${
              isSettingsActive
                ? 'bg-gradient-to-br from-[var(--accent)]/20 to-[var(--accent)]/8 text-[var(--accent)] font-bold border border-[var(--accent)]/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                : 'text-[var(--text-muted)] border border-transparent hover:text-[var(--accent)] hover:bg-[var(--accent)]/10'
            } ${!isExpanded ? 'justify-center px-0' : ''}`}
          >
            {isSettingsActive && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-[var(--accent)]"
              />
            )}
            <FilledIcon
              name="setting-two"
              tone="slate"
              size={21}
              className={`transition-transform duration-150 ${isSettingsActive ? 'scale-105' : 'opacity-85 group-hover:opacity-100 group-hover:scale-105'}`}
            />
            {isExpanded && <span className="truncate">Settings</span>}
          </button>

          {!isExpanded && (
            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-slate-900/95 dark:bg-slate-950/95 border border-[var(--border)] text-white text-[11px] font-medium shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150 z-50 whitespace-nowrap">
              Settings
            </div>
          )}
        </div>

        {/* Profile / Avatar Menu */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setIsProfileOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={isProfileOpen}
            aria-label="User Profile & Settings"
            className={`w-full flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[var(--accent)]/10 focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none transition-colors cursor-pointer group ${
              !isExpanded ? 'justify-center' : ''
            }`}
          >
            <div className="shrink-0 transition-transform group-hover:scale-105">
              <FilledIcon name="user" tone="sky" size={24} />
            </div>
            {isExpanded && (
              <div className="flex flex-col text-left overflow-hidden">
                <span className="text-[11px] font-bold text-[var(--text)] truncate">
                  {isHRAdmin ? 'Team Admin' : userPlan === 'team' ? 'Team Member' : userPlan === 'pro' ? 'Pro Member' : 'Free Trial'}
                </span>
                <span className="text-[10px] text-[var(--text-muted)] font-mono">
                  L{levelInfo.level} · {levelInfo.name}
                </span>
              </div>
            )}
          </button>

          {/* Profile Dropdown Popup */}
          {isProfileOpen && (
            <div
              role="menu"
              className="absolute left-full bottom-0 ml-3 w-56 p-3 rounded-2xl glass-2 border border-[var(--border)] shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150 space-y-2.5"
            >
              {/* Level & Points Progress */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--text)]">
                  <span>Level {levelInfo.level} · {levelInfo.name}</span>
                  <span className="text-[11px] font-mono text-[var(--accent)]">{points.toLocaleString()} pts</span>
                </div>
                <div className="w-full h-1.5 rounded-full overflow-hidden bg-[var(--track-bg)]">
                  <div
                    className="h-full bg-[var(--accent)] transition-all duration-300"
                    style={{ width: `${levelInfo.percent}%` }}
                  />
                </div>
                <p className="text-[10px] text-[var(--text-muted)] font-mono flex items-center gap-1">
                  {levelInfo.level >= 4 ? (
                    <>
                      <FilledIcon name="trophy" tone="amber" size={14} />
                      <span>Max Level Reached</span>
                    </>
                  ) : (
                    `${Math.round(levelInfo.percent)}% to next level`
                  )}
                </p>
              </div>

              {/* HR Portal Option (HR Admin Only) */}
              {isHRAdmin && (
                <div className="border-t border-[var(--border)] pt-2 space-y-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActiveTab('HR_PORTAL');
                      setIsProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer text-left"
                  >
                    <FilledIcon name="building-four" tone="amber" size={17} />
                    <span>Team Portal</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Floating Level Up Toast Notification */}
      {levelUpToast && (
        <div className="absolute left-full bottom-14 ml-3 p-2.5 rounded-xl bg-[var(--success)]/20 border border-[var(--success)]/40 text-[var(--success)] text-xs font-bold flex items-center gap-2 shadow-xl backdrop-blur-md z-50 whitespace-nowrap">
          <span>{levelUpToast}</span>
        </div>
      )}
    </aside>
  </div>
  );
};
