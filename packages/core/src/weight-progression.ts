import type { DoubleRule, LinearRule } from './progression';

/**
 * How the working weight of a slot moves (task 031, SPEC programs 3 and decisions 1–2): double
 * progression — up a step once every planned set reaches the top of the range; linear (5×5) — up
 * a step after every session with all sets done. A run of failures offers a 10 % rollback, which
 * the athlete accepts or not: the weight never drops by itself.
 */

export interface LoadStepSettings {
  /** Barbell, machine, cable. */
  barbell: number;
  /** Squats, hinges, lunges on a barbell or a machine. */
  legs: number;
  /** Dumbbells and kettlebells, per hand; the athlete can change it (1 / 2 / 2,5). */
  dumbbellStep: number;
  /** Added weight of pull-ups and dips. */
  bodyweight: number;
}

/** The dumbbell steps the athlete can pick in the profile (task 032), kg per hand. */
export const DUMBBELL_STEPS = [1, 2, 2.5] as const;

export const DEFAULT_LOAD_STEP_SETTINGS: LoadStepSettings = {
  barbell: 2.5,
  legs: 5,
  dumbbellStep: 2,
  bodyweight: 2.5,
};

/** Equipment, movements and muscles are catalog.ts keys, as strings — as the API and imports hold them. */
export interface StepExercise {
  equipment: readonly string[];
  movements: readonly string[];
  primaryMuscles?: readonly string[];
  bodyweightLoaded: boolean;
}

const LEG_MOVEMENTS = ['squat', 'hinge', 'single-leg'];
/** Imported exercises carry no movements (task 024): their primary muscles tell legs apart. */
const LEG_MUSCLES = ['quads', 'hamstrings', 'glutes'];

/** The weight step of an exercise (SPEC programs, decision 1). */
export function loadStep(exercise: StepExercise, settings: Partial<LoadStepSettings> = {}): number {
  const s = { ...DEFAULT_LOAD_STEP_SETTINGS, ...settings };
  if (exercise.bodyweightLoaded) return s.bodyweight;
  const has = (e: string) => exercise.equipment.includes(e);
  if (has('dumbbells') || has('kettlebell')) return s.dumbbellStep;
  const heavy = has('barbell') || has('machine') || has('ez-bar');
  const legs =
    exercise.movements.some((m) => LEG_MOVEMENTS.includes(m)) ||
    (exercise.primaryMuscles ?? []).some((m) => LEG_MUSCLES.includes(m));
  if (heavy && legs) return s.legs;
  return s.barbell;
}

/** Down to the step below (35 from 36 with a step of 2,5). */
export const floorToStep = (value: number, step: number) =>
  step > 0 ? Math.floor(value / step + 1e-9) * step : value;

export interface RollbackSettings {
  /** The rolled-back weight is this share of the current one, floored to the step. */
  rollbackShare: number;
  /** Failed sessions in a row that offer the rollback. */
  rollbackAfter: number;
}

export const DEFAULT_DOUBLE_SETTINGS: RollbackSettings = { rollbackShare: 0.9, rollbackAfter: 2 };
export const DEFAULT_LINEAR_SETTINGS: RollbackSettings = { rollbackShare: 0.9, rollbackAfter: 3 };

export type LoadSuggestion = 'increase' | 'hold' | 'rollback';

export interface NextLoad {
  /** The weight of the next session: up a step, or the same (a rollback waits for the athlete). */
  load: number;
  failuresInRow: number;
  suggestion: LoadSuggestion;
  /** With 'rollback': the weight offered, "Снизить до … кг?". */
  rollbackLoad: number | null;
}

interface NextLoadInput<R> {
  rule: R;
  /** The slot's working weight the session was planned with. */
  load: number;
  /** Reps of the sets done, in order; extra sets beyond the plan do not count. */
  reps: readonly number[];
  failuresInRow: number;
  step: number;
}

/** The planned sets as done: a missing one is 0 reps, extras are left out. */
const plannedReps = (sets: number, reps: readonly number[]) =>
  Array.from({ length: sets }, (_, i) => reps[i] ?? 0);

function failed(
  load: number,
  failuresInRow: number,
  step: number,
  settings: RollbackSettings,
): NextLoad {
  const failures = failuresInRow + 1;
  const rollback = failures >= settings.rollbackAfter;
  return {
    load,
    failuresInRow: failures,
    suggestion: rollback ? 'rollback' : 'hold',
    rollbackLoad: rollback ? floorToStep(load * settings.rollbackShare, step) : null,
  };
}

/**
 * Double progression after a session: every planned set at the top of the range → a step up;
 * a set below the bottom → a failure (two in a row offer −10 %); otherwise the same weight, and
 * the failures start again.
 */
export function nextDoubleLoad(
  input: NextLoadInput<DoubleRule>,
  settings: Partial<RollbackSettings> = {},
): NextLoad {
  const s = { ...DEFAULT_DOUBLE_SETTINGS, ...settings };
  const reps = plannedReps(input.rule.sets, input.reps);
  if (reps.every((r) => r >= input.rule.repsMax))
    return {
      load: input.load + input.step,
      failuresInRow: 0,
      suggestion: 'increase',
      rollbackLoad: null,
    };
  if (reps.some((r) => r < input.rule.repsMin))
    return failed(input.load, input.failuresInRow, input.step, s);
  return { load: input.load, failuresInRow: 0, suggestion: 'hold', rollbackLoad: null };
}

/**
 * Linear progression after a session: all planned sets done → a step up; otherwise the same weight
 * and one more failure (three in a row on it offer −10 %).
 */
export function nextLinearLoad(
  input: NextLoadInput<LinearRule>,
  settings: Partial<RollbackSettings> = {},
): NextLoad {
  const s = { ...DEFAULT_LINEAR_SETTINGS, ...settings };
  const reps = plannedReps(input.rule.sets, input.reps);
  if (reps.every((r) => r >= input.rule.reps))
    return {
      load: input.load + input.step,
      failuresInRow: 0,
      suggestion: 'increase',
      rollbackLoad: null,
    };
  return failed(input.load, input.failuresInRow, input.step, s);
}
