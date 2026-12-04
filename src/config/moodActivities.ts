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
    title: 'Calm Breathing',
    durationLabel: '1 min',
    durationSec: 60,
    reason: 'Helps you relax fast by breathing in for 4s, holding for 4s, and breathing out for 4s.',
    actionType: 'navigate_breathing',
  },
  'grounding-54321': {
    id: 'grounding-54321',
    title: '5-4-3-2-1 Calm Down',
    durationLabel: '2.5 mins',
    durationSec: 150,
    reason: 'Slows down busy thoughts by noticing simple things you can see, hear, and touch.',
    actionType: 'component',
    componentKey: 'grounding',
  },
  'bubble-pop': {
    id: 'bubble-pop',
    title: 'Bubble Pop Game',
    durationLabel: '1 min',
    durationSec: 60,
    reason: 'A fun, easy mini-game to take your mind off stress and refresh your mood.',
    actionType: 'navigate_games',
  },
  'desk-stretch': {
    id: 'desk-stretch',
    title: 'Desk Stretch',
    durationLabel: '2 mins',
    durationSec: 120,
    reason: 'Relaxes a stiff neck, tight shoulders, and tired back right at your desk.',
    actionType: 'component',
    componentKey: 'desk-stretch',
  },
  'eye-rest-20-20-20': {
    id: 'eye-rest-20-20-20',
    title: '20s Eye Rest',
    durationLabel: '20s',
    durationSec: 20,
    reason: 'Rests tired eyes by looking at something far away for 20 seconds.',
    actionType: 'component',
    componentKey: 'eye-rest',
  },
  'log-water': {
    id: 'log-water',
    title: 'Drink Water',
    durationLabel: 'Quick',
    durationSec: 15,
    reason: 'A glass of water helps wake up your mind and keeps your energy steady.',
    actionType: 'log_water',
  },
  'brain-dump': {
    id: 'brain-dump',
    title: 'Clear Your Mind',
    durationLabel: '2 mins',
    durationSec: 120,
    reason: 'Write down whatever is on your mind in a private note so you can think clearly again.',
    actionType: 'component',
    componentKey: 'brain-dump',
  },
  'walk-timer': {
    id: 'walk-timer',
    title: 'Short Walk',
    durationLabel: '3 mins',
    durationSec: 180,
    reason: 'Stepping away for a short 3-minute walk refreshes your body and brings new ideas.',
    actionType: 'component',
    componentKey: 'walk-timer',
  },
  'kudos-note': {
    id: 'kudos-note',
    title: 'Thank Someone',
    durationLabel: '2 mins',
    durationSec: 120,
    reason: 'Sending a kind thank-you message to a teammate helps you feel connected.',
    actionType: 'component',
    componentKey: 'kudos-note',
  },
  'gratitude-note': {
    id: 'gratitude-note',
    title: '3 Good Things',
    durationLabel: '2 mins',
    durationSec: 120,
    reason: 'Writing three good things from today quickly lifts your mood.',
    actionType: 'component',
    componentKey: 'gratitude-note',
  },
  'task-triage': {
    id: 'task-triage',
    title: 'Pick Top 1 Task',
    durationLabel: '2 mins',
    durationSec: 120,
    reason: 'Makes a busy to-do list feel easy by choosing just one task to do first.',
    actionType: 'component',
    componentKey: 'task-triage',
  },
  'energizer': {
    id: 'energizer',
    title: 'Quick Energy Boost',
    durationLabel: '60s',
    durationSec: 60,
    reason: '1 minute of light movement wakes up your body when you feel sleepy or bored.',
    actionType: 'component',
    componentKey: 'energizer',
  },
  'long-exhale-breathing': {
    id: 'long-exhale-breathing',
    title: 'Slow Breath Out',
    durationLabel: '40s',
    durationSec: 40,
    reason: 'Breathing in for 4s and slowly out for 6s helps let go of anger or stress.',
    actionType: 'component',
    componentKey: 'long-exhale',
  },
  'start-focus-session': {
    id: 'start-focus-session',
    title: 'Start Focus Timer',
    durationLabel: '25 mins',
    durationSec: 1500,
    reason: 'Use your good energy right now to start a focused work session.',
    actionType: 'navigate_timer',
  },
};

export const MOODS_CONFIG: MoodItem[] = [
  {
    id: 'anxious',
    emoji: '😰',
    title: 'Stressed / Worried',
    subtitle: 'Feeling tense, worried, or under pressure',
    primaryActivityId: '3-phase-breathing',
    alternativeActivityIds: ['grounding-54321', 'bubble-pop'],
  },
  {
    id: 'physically-tired',
    emoji: '🥱',
    title: 'Tired Body',
    subtitle: 'Low energy, stiff neck, or sore shoulders',
    primaryActivityId: 'desk-stretch',
    alternativeActivityIds: ['eye-rest-20-20-20', 'log-water'],
  },
  {
    id: 'mentally-blocked',
    emoji: '🤯',
    title: 'Stuck on Work',
    subtitle: 'Hard to think clearly or solve a problem',
    primaryActivityId: 'brain-dump',
    alternativeActivityIds: ['walk-timer'],
  },
  {
    id: 'isolated',
    emoji: '🤝',
    title: 'Feeling Alone',
    subtitle: 'Working by yourself for a long time',
    primaryActivityId: 'kudos-note',
    alternativeActivityIds: ['gratitude-note'],
  },
  {
    id: 'overwhelmed',
    emoji: '🌪️',
    title: 'Too Much to Do',
    subtitle: 'Too many tasks and hard to focus',
    primaryActivityId: 'task-triage',
    alternativeActivityIds: ['3-phase-breathing'],
  },
  {
    id: 'bored',
    emoji: '😴',
    title: 'Bored / Low Energy',
    subtitle: 'Feeling sleepy or hard to stay interested',
    primaryActivityId: 'energizer',
    alternativeActivityIds: ['bubble-pop'],
  },
  {
    id: 'frustrated',
    emoji: '😤',
    title: 'Frustrated / Annoyed',
    subtitle: 'Upset because things are not going smoothly',
    primaryActivityId: 'long-exhale-breathing',
    alternativeActivityIds: ['brain-dump'],
  },
  {
    id: 'eye-strain',
    emoji: '👁️',
    title: 'Tired Eyes / Headache',
    subtitle: 'Sore eyes or head pain from screen time',
    primaryActivityId: 'eye-rest-20-20-20',
    alternativeActivityIds: ['log-water'],
  },
  {
    id: 'feeling-good',
    emoji: '✨',
    title: 'Feeling Good',
    subtitle: 'Clear mind, good energy, ready to work',
    primaryActivityId: 'start-focus-session',
    alternativeActivityIds: ['log-water'],
  },
];
