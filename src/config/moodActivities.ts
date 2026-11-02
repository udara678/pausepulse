export type ActivityActionType =
  | 'component'
  | 'navigate_timer'
  | 'navigate_breathing'
  | 'navigate_games'
  | 'log_water';

export interface MoodActivityConfig {
  id: string;
  title: string;
  durationLabel: string;
  durationSec: number;
  reason: string;
  actionType: ActivityActionType;
  componentKey?: string;
  iconName?: string;
}

export interface MoodItem {
  id: string;
  emoji: string;
  title: string;
  subtitle: string;
  primaryActivityId: string;
  alternativeActivityIds: string[];
}

export const ACTIVITIES_MAP: Record<string, MoodActivityConfig> = {
  '3-phase-breathing': {
    id: '3-phase-breathing',
    title: '3-Phase Breathing',
    durationLabel: '1 min',
    durationSec: 60,
    reason: 'Calms your nervous system with a balanced 4-second breath rhythm.',
    actionType: 'navigate_breathing',
  },
  'grounding-54321': {
    id: 'grounding-54321',
    title: 'Grounding 5-4-3-2-1',
    durationLabel: '2 mins',
    durationSec: 120,
    reason: 'Steadies racing thoughts by anchoring your attention in what you see, hear, and feel.',
    actionType: 'component',
    componentKey: 'grounding',
  },
  'bubble-pop': {
    id: 'bubble-pop',
    title: 'Bubble Pop',
    durationLabel: '1 min',
    durationSec: 60,
    reason: 'A playful mini-game to relieve micro-stress and refresh your energy.',
    actionType: 'navigate_games',
  },
  'desk-stretch': {
    id: 'desk-stretch',
    title: 'Desk Stretch',
    durationLabel: '2 mins',
    durationSec: 120,
    reason: 'Eases neck and shoulder tension while improving circulation.',
    actionType: 'component',
    componentKey: 'desk-stretch',
  },
  'eye-rest-20-20-20': {
    id: 'eye-rest-20-20-20',
    title: 'Eye Rest 20-20-20',
    durationLabel: '20s',
    durationSec: 20,
    reason: 'Relieves eye strain and screen fatigue by resting your gaze on distant objects.',
    actionType: 'component',
    componentKey: 'eye-rest',
  },
  'log-water': {
    id: 'log-water',
    title: 'Log Water',
    durationLabel: 'Quick',
    durationSec: 15,
    reason: 'Drinking water keeps your energy, focus, and stamina steady throughout the day.',
    actionType: 'log_water',
  },
  'brain-dump': {
    id: 'brain-dump',
    title: 'Brain Dump',
    durationLabel: '2 mins',
    durationSec: 120,
    reason: 'Clears mental clutter by writing down racing thoughts and distractions into a private space.',
    actionType: 'component',
    componentKey: 'brain-dump',
  },
  'walk-timer': {
    id: 'walk-timer',
    title: 'Walk Timer',
    durationLabel: '3 mins',
    durationSec: 180,
    reason: 'A short walk refreshes blood flow and sparks fresh thinking.',
    actionType: 'component',
    componentKey: 'walk-timer',
  },
  'kudos-note': {
    id: 'kudos-note',
    title: 'Kudos Note',
    durationLabel: '2 mins',
    durationSec: 120,
    reason: 'Sending genuine recognition helps overcome isolation and builds team connection.',
    actionType: 'component',
    componentKey: 'kudos-note',
  },
  'gratitude-note': {
    id: 'gratitude-note',
    title: 'Gratitude Note',
    durationLabel: '2 mins',
    durationSec: 120,
    reason: 'Focusing on what went well lifts your mood during high-pressure work.',
    actionType: 'component',
    componentKey: 'gratitude-note',
  },
  'task-triage': {
    id: 'task-triage',
    title: 'Task Triage',
    durationLabel: '2 mins',
    durationSec: 120,
    reason: 'Clears mental overwhelm by finding your single most important next step.',
    actionType: 'component',
    componentKey: 'task-triage',
  },
  'energizer': {
    id: 'energizer',
    title: 'Energizer',
    durationLabel: '60s',
    durationSec: 60,
    reason: 'Quick movements boost blood flow to help shake off midday tiredness.',
    actionType: 'component',
    componentKey: 'energizer',
  },
  'long-exhale-breathing': {
    id: 'long-exhale-breathing',
    title: 'Long-Exhale Breathing',
    durationLabel: '1 min',
    durationSec: 60,
    reason: 'Extending the exhale (4s in, 6s out) calms your nervous system and eases frustration.',
    actionType: 'component',
    componentKey: 'long-exhale',
  },
  'start-focus-session': {
    id: 'start-focus-session',
    title: 'Start Focus Session',
    durationLabel: '25 mins',
    durationSec: 1500,
    reason: 'Make the most of good energy and clear focus to dive into deep work.',
    actionType: 'navigate_timer',
  },
};

export const MOODS_CONFIG: MoodItem[] = [
  {
    id: 'anxious',
    emoji: '😰',
    title: 'Anxious / Stressed',
    subtitle: 'High mental tension & nervous energy',
    primaryActivityId: '3-phase-breathing',
    alternativeActivityIds: ['grounding-54321', 'bubble-pop'],
  },
  {
    id: 'physically-tired',
    emoji: '🥱',
    title: 'Physically Tired',
    subtitle: 'Heavy limbs, posture slouch & fatigue',
    primaryActivityId: 'desk-stretch',
    alternativeActivityIds: ['eye-rest-20-20-20', 'log-water'],
  },
  {
    id: 'mentally-blocked',
    emoji: '🤯',
    title: 'Mentally Blocked',
    subtitle: 'Stuck on problem or cognitive loop',
    primaryActivityId: 'brain-dump',
    alternativeActivityIds: ['walk-timer'],
  },
  {
    id: 'isolated',
    emoji: '🤝',
    title: 'Isolated / Distant',
    subtitle: 'Solo deep work gap & feeling disconnected',
    primaryActivityId: 'kudos-note',
    alternativeActivityIds: ['gratitude-note'],
  },
  {
    id: 'overwhelmed',
    emoji: '🌪️',
    title: 'Overwhelmed',
    subtitle: 'Too many tabs, deadlines & scattered focus',
    primaryActivityId: 'task-triage',
    alternativeActivityIds: ['3-phase-breathing'],
  },
  {
    id: 'bored',
    emoji: '😴',
    title: 'Bored / Lethargic',
    subtitle: 'Low dopamine & dragging through tasks',
    primaryActivityId: 'energizer',
    alternativeActivityIds: ['bubble-pop'],
  },
  {
    id: 'frustrated',
    emoji: '😤',
    title: 'Frustrated / Irritated',
    subtitle: 'Blockers, debugging friction & agitated mood',
    primaryActivityId: 'long-exhale-breathing',
    alternativeActivityIds: ['brain-dump'],
  },
  {
    id: 'eye-strain',
    emoji: '👁️',
    title: 'Eye Strain / Headache',
    subtitle: 'Screen glare, burning eyes & tension headache',
    primaryActivityId: 'eye-rest-20-20-20',
    alternativeActivityIds: ['log-water'],
  },
  {
    id: 'feeling-good',
    emoji: '✨',
    title: 'Feeling Good',
    subtitle: 'High clarity, energized & ready to create',
    primaryActivityId: 'start-focus-session',
    alternativeActivityIds: ['log-water'],
  },
];
