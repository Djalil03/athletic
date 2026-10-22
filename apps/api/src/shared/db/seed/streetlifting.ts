import {
  DEFAULT_PROGRESSION_SETTINGS,
  type Equipment,
  type ProgramGoal,
  type ProgramLevel,
  type ProgramProgression,
  type ProgressionRule,
} from '@athletic/core';
import type { SetModifiers } from '../schema.js';

/**
 * Djalil's streetlifting programme (author tier).
 * Strength: 3 sets, weekly rep wave 6–8 → 4–5 → 2–3 → deload.
 * Volume: 5 sets, one rep target per block: 10 → 9 → 8. Calibrated so 5×10 ≈ 65 % of 1RM.
 *
 * Accessory, leg and arm prescriptions are placeholders to be tuned in the admin panel.
 */

const strengthWave: ProgressionRule = {
  type: 'repWave',
  sets: 3,
  weeks: [{ reps: [6, 8] }, { reps: [4, 5] }, { reps: [2, 3] }, { deload: true, percent: 0.6 }],
};
const volumeSteps: ProgressionRule = {
  type: 'blockStep',
  sets: 5,
  repsByBlock: [10, 9, 8],
  intensity: 0.89,
};

const main = { strength: strengthWave, volume: volumeSteps };
const pausedAccessory = {
  strength: { type: 'straight', sets: 3, reps: 6, intensity: 0.85 },
  volume: { type: 'straight', sets: 4, reps: 8, intensity: 0.85 },
} satisfies Record<string, ProgressionRule>;
const light = (sets: number, reps: number) =>
  ({
    strength: { type: 'straight', sets, reps, intensity: 0.85 },
    volume: { type: 'straight', sets, reps, intensity: 0.85 },
  }) satisfies Record<string, ProgressionRule>;

const pause: SetModifiers = { pause: { seconds: 2, at: 'bottom' } };

export interface SeedSessionExercise {
  exercise: string;
  role?: 'main' | 'accessory';
  alternatives?: string[];
  rules: Record<string, ProgressionRule>;
  modifiers?: SetModifiers;
  /** Same value = a superset. */
  groupId?: string;
}

export interface SeedProgram {
  slug: string;
  tier: 'author' | 'base';
  sport: string;
  variants: string[];
  weeksPerBlock: number;
  blocks: number;
  /** How the 1RM changes, per variant (task 009). */
  progression: ProgramProgression;
  /** The catalogue card and the pick (task 033). */
  meta: {
    goal: ProgramGoal;
    level: ProgramLevel;
    daysPerWeek: number[];
    sessionMinutes: number;
    equipment: Equipment[];
    /** The admin publishes the rest after reading them through (task 034). */
    published: boolean;
  };
  ru: { name: string; description: string; fitsIf?: string };
  en: { name: string; description: string; fitsIf?: string };
  kk?: { name: string; description: string; fitsIf?: string };
  sessions: {
    key: string;
    ru: string;
    en: string;
    kk?: string;
    exercises: SeedSessionExercise[];
  }[];
}

export const STREETLIFTING: SeedProgram = {
  slug: 'streetlifting',
  tier: 'author',
  sport: 'streetlifting',
  variants: ['strength', 'volume'],
  weeksPerBlock: 4,
  blocks: 3,
  // Strength: the 1RM changes only through the wave review after a block; volume: never by
  // kilograms — fewer reps per block raise the weight by themselves (SPEC R10).
  progression: {
    strength: { type: 'waveReview', increments: [...DEFAULT_PROGRESSION_SETTINGS.increments] },
    volume: { type: 'none' },
  },
  meta: {
    goal: 'sport',
    level: 'intermediate',
    daysPerWeek: [5],
    sessionMinutes: 75,
    equipment: [],
    published: true,
  },
  ru: {
    name: 'Стритлифтинг',
    description:
      'Две основные тренировки в неделю: упор на турник и упор на брусья, вторым движением — подсобка с паузами. Плюс лёгкие ноги и две тренировки под армрестлинг.',
  },
  en: {
    name: 'Streetlifting',
    description:
      'Two main sessions a week — pull-up focus and dip focus, the other lift as a paused accessory. Plus light legs and two armwrestling sessions.',
  },
  sessions: [
    {
      key: 'A',
      ru: 'Турник',
      en: 'Pull-up day',
      exercises: [
        { exercise: 'weighted-pull-up', rules: main },
        { exercise: 'weighted-dip', role: 'accessory', rules: pausedAccessory, modifiers: pause },
      ],
    },
    {
      key: 'B',
      ru: 'Брусья',
      en: 'Dip day',
      exercises: [
        { exercise: 'weighted-dip', rules: main },
        {
          exercise: 'weighted-pull-up',
          role: 'accessory',
          rules: pausedAccessory,
          modifiers: pause,
        },
      ],
    },
    {
      key: 'legs',
      ru: 'Ноги',
      en: 'Legs',
      exercises: [
        {
          exercise: 'back-squat',
          alternatives: ['leg-press', 'bulgarian-split-squat', 'walking-lunge', 'leg-extension'],
          rules: light(3, 10),
        },
        { exercise: 'standing-calf-raise', role: 'accessory', rules: light(3, 15) },
      ],
    },
    {
      key: 'arm1',
      ru: 'Арм 1',
      en: 'Arm 1',
      exercises: [
        { exercise: 'hammer-curl', alternatives: ['barbell-curl'], rules: light(3, 10) },
        { exercise: 'cable-pronation', rules: light(3, 10) },
        { exercise: 'cable-side-pressure', rules: light(3, 10) },
        { exercise: 'gripper', role: 'accessory', rules: light(3, 12) },
      ],
    },
    {
      key: 'arm2',
      ru: 'Арм 2',
      en: 'Arm 2',
      exercises: [
        { exercise: 'cable-supination', rules: light(3, 10) },
        { exercise: 'wrist-radial-deviation', rules: light(3, 10) },
        { exercise: 'wrist-ulnar-deviation', rules: light(3, 10) },
        { exercise: 'wrist-curl', role: 'accessory', rules: light(3, 12) },
        { exercise: 'reverse-wrist-curl', role: 'accessory', rules: light(2, 12) },
      ],
    },
  ],
};
