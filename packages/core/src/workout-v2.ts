import type { Equipment, Mechanic } from './catalog';
import { totalLoadOf } from './load';
import { bestOneRepMax, type PerformedSet } from './strength';
import { floorToStep } from './weight-progression';

/**
 * The workout of v2 (task 047, SPEC app-v2 W6–W8, H2, H5): warm-up sets, the rest target, a
 * personal record, the tonnage and how long a session takes.
 */

export interface WarmupSettings {
  /** An empty barbell, kg. */
  bar: number;
  /** From this working weight a warm-up comes by itself (W6). */
  minAutoLoad: number;
  /** After the empty bar: percent of the working weight × reps. */
  barbell: readonly { percent: number; reps: number }[];
  barReps: number;
  machine: readonly { percent: number; reps: number }[];
  /** Body weight + added: percent of the added weight × reps. */
  bodyweight: readonly { percent: number; reps: number }[];
}

export const DEFAULT_WARMUP_SETTINGS: WarmupSettings = {
  bar: 20,
  minAutoLoad: 40,
  barbell: [
    { percent: 60, reps: 5 },
    { percent: 80, reps: 3 },
  ],
  barReps: 10,
  machine: [
    { percent: 40, reps: 10 },
    { percent: 60, reps: 5 },
    { percent: 80, reps: 3 },
  ],
  bodyweight: [
    { percent: 0, reps: 5 },
    { percent: 50, reps: 3 },
    { percent: 75, reps: 2 },
  ],
};

export interface WarmupSet {
  /** On the bar / belt, kg (the added weight for pull-ups and dips). */
  load: number;
  reps: number;
  /** Of the working weight (of the added weight for pull-ups and dips), rounded. */
  percent: number;
}

export interface WarmupExercise {
  equipment: readonly Equipment[];
  bodyweightLoaded: boolean;
}

const isBarbell = (e: WarmupExercise) => e.equipment.includes('barbell');

/**
 * The warm-up before a working weight (W6): an empty bar × 10, 60 % × 5, 80 % × 3 on a barbell;
 * 40 / 60 / 80 % on a machine or anything else; 0 / 50 / 75 % of the added weight for pull-ups
 * and dips. Rounded down to the step; a step equal to the one before or to the working weight is
 * left out.
 */
export function warmupSets(
  input: WarmupExercise & { load: number; step: number },
  settings: WarmupSettings = DEFAULT_WARMUP_SETTINGS,
): WarmupSet[] {
  const { load, step } = input;
  const percentOf = (kg: number) => (load > 0 ? Math.round((kg / load) * 100) : 0);
  let steps: { load: number; reps: number; percent: number }[];
  if (input.bodyweightLoaded)
    steps = settings.bodyweight.map((s) => ({
      load: floorToStep((load * s.percent) / 100, step),
      reps: s.reps,
      percent: s.percent,
    }));
  else if (isBarbell(input))
    steps = [
      { load: settings.bar, reps: settings.barReps, percent: percentOf(settings.bar) },
      // Nothing under the empty bar.
      ...settings.barbell.map((s) => ({
        load: Math.max(settings.bar, floorToStep((load * s.percent) / 100, step)),
        reps: s.reps,
        percent: s.percent,
      })),
    ];
  else
    steps = settings.machine.map((s) => ({
      load: floorToStep((load * s.percent) / 100, step),
      reps: s.reps,
      percent: s.percent,
    }));
  const kept: WarmupSet[] = [];
  for (const s of steps) {
    const before = kept.at(-1);
    // The bodyweight start (0 kg) is a real step; any other step must be lighter than the work.
    if (before && s.load <= before.load) continue;
    if (s.load >= load && !(input.bodyweightLoaded && s.load === 0)) continue;
    kept.push(s);
  }
  return kept;
}

export interface AutoWarmupExercise extends WarmupExercise {
  mechanic: Mechanic | null;
}

/**
 * The warm-up comes by itself (W6) for the first exercise of the workout only: a compound one on
 * a barbell or a machine (a cable too), from 40 kg. Elsewhere it is «Добавить разминку».
 */
export function autoWarmup(
  exercise: AutoWarmupExercise,
  load: number | null,
  index: number,
  settings: WarmupSettings = DEFAULT_WARMUP_SETTINGS,
): boolean {
  const onIron = (['barbell', 'machine', 'cable'] as const).some((e) =>
    exercise.equipment.includes(e),
  );
  return (
    index === 0 &&
    exercise.mechanic === 'compound' &&
    !exercise.bodyweightLoaded &&
    onIron &&
    load !== null &&
    load >= settings.minAutoLoad
  );
}

export interface RestTargets {
  /** Heavy sets (up to `heavyReps` reps), seconds. */
  heavy: number;
  heavyReps: number;
  compound: number;
  isolation: number;
}

export const DEFAULT_REST_TARGETS: RestTargets = {
  heavy: 180,
  heavyReps: 5,
  compound: 120,
  isolation: 75,
};

/** The rest to aim for after a set (W7, decision 4): 3:00 heavy, 2:00 compound, 1:15 else. */
export function restTarget(
  exercise: { mechanic: Mechanic | null },
  reps: number,
  targets: RestTargets = DEFAULT_REST_TARGETS,
): number {
  if (reps <= targets.heavyReps) return targets.heavy;
  return exercise.mechanic === 'compound' ? targets.compound : targets.isolation;
}

/** How much a set must beat the best estimate to count — the estimates are rounded. */
const RECORD_MARGIN = 0.05;

/**
 * A personal record (W8): the set's 1RM estimate (core bestOneRepMax, of the total load) above the
 * best estimate of this exercise before. No history — the first time is no record.
 */
export function isPersonalRecord(set: PerformedSet, bestBefore: number | null): boolean {
  if (bestBefore === null) return false;
  return bestOneRepMax([set]) > bestBefore + RECORD_MARGIN;
}

export interface TonnageSet {
  /** On the bar / belt, kg. */
  load: number;
  reps: number;
  kind?: 'working' | 'warmup';
  bodyweightLoaded: boolean;
}

/** Kilograms lifted (H5, W9): total load × reps of the working sets; the warm-up not counted. */
export function workoutTonnage(sets: readonly TonnageSet[], bodyweight: number | null): number {
  let sum = 0;
  for (const s of sets) {
    if (s.kind === 'warmup') continue;
    if (s.bodyweightLoaded && bodyweight === null) continue;
    sum += totalLoadOf(s, s.load, bodyweight ?? undefined) * s.reps;
  }
  return Math.round(sum * 10) / 10;
}

export interface DurationSettings {
  /** Seconds a set takes. */
  setSeconds: number;
  /** Minutes the warm-up of the workout adds. */
  warmupMinutes: number;
  roundTo: number;
}

export const DEFAULT_DURATION_SETTINGS: DurationSettings = {
  setSeconds: 40,
  warmupMinutes: 5,
  roundTo: 5,
};

/**
 * How long a session takes (H2): every set × (40 s + its rest target), 5 minutes more with a
 * warm-up, rounded to 5 minutes (at least 5).
 */
export function estimateDuration(
  plan: {
    exercises: readonly { sets: number; reps: number; mechanic: Mechanic | null }[];
    warmup?: boolean;
  },
  settings: DurationSettings = DEFAULT_DURATION_SETTINGS,
): number {
  let seconds = 0;
  for (const e of plan.exercises)
    seconds += e.sets * (settings.setSeconds + restTarget({ mechanic: e.mechanic }, e.reps));
  const minutes = seconds / 60 + (plan.warmup ? settings.warmupMinutes : 0);
  return Math.max(settings.roundTo, Math.round(minutes / settings.roundTo) * settings.roundTo);
}
