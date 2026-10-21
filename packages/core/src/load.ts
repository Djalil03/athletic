import { percentOfOneRepMax } from './strength';

/** Exercise properties that change how load is computed. */
export interface ExerciseLoadProfile {
  /**
   * Weighted body-weight movement (pull-ups, dips): total load = body weight + added weight,
   * and the app prescribes only the added part.
   */
  bodyweightLoaded: boolean;
  /**
   * How well the movement tolerates many reps relative to the formulas (1 = as formulas say).
   * Pull-ups are well below 1, presses close to 1. Applied to multi-rep prescriptions only.
   */
  repTolerance?: number;
}

export interface LoadSettings {
  /** Extra reps of reserve added to the target before reading the % table. */
  reserveForSets: (sets: number) => number;
  /** repTolerance only applies from this many target reps. */
  toleranceFromReps: number;
  /** Smallest plate step, kg. */
  roundTo: number;
}

/**
 * Defaults: formulas describe ONE set to failure. To make *all* sets land just short of
 * failure we read the table a couple of reps higher: +1 for 3 sets, +2 for 5 and more.
 */
export const DEFAULT_LOAD_SETTINGS: LoadSettings = {
  reserveForSets: (sets) => (sets >= 5 ? 2 : sets >= 3 ? 1 : 0),
  toleranceFromReps: 6,
  roundTo: 1.25,
};

export interface WorkingLoadInput {
  oneRepMax: number;
  /** Reps to prescribe per set. */
  reps: number;
  sets: number;
  exercise: ExerciseLoadProfile;
  /** Required when exercise.bodyweightLoaded. */
  bodyweight?: number;
  /** Extra multiplier from the progression rule (calibration knob, 1 = none). */
  intensity?: number;
  /** Explicit share of 1RM — skips the formula table (deload, fixed % programmes). */
  fixedPercent?: number;
  settings?: Partial<LoadSettings>;
}

export interface WorkingLoad {
  /** Share of 1RM used, after all multipliers. */
  percent: number;
  /** Total load (incl. body weight for weighted body-weight lifts), kg, rounded. */
  totalLoad: number;
  /** What to put on the bar / belt, kg, rounded. For body-weight lifts this is the added weight. */
  prescribedLoad: number;
  /** Body-weight lift where the target is below body weight: do it unweighted (or assisted). */
  belowBodyweight: boolean;
}

export function roundToStep(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.round(value / step) * step;
}

export function workingLoad(input: WorkingLoadInput): WorkingLoad {
  const settings = { ...DEFAULT_LOAD_SETTINGS, ...input.settings };
  const { exercise } = input;

  let percent: number;
  if (input.fixedPercent !== undefined) {
    percent = input.fixedPercent;
  } else {
    const reserve = settings.reserveForSets(input.sets);
    percent = percentOfOneRepMax(Math.max(1, input.reps + reserve));
    if (input.reps >= settings.toleranceFromReps) {
      percent *= exercise.repTolerance ?? 1;
    }
  }
  percent *= input.intensity ?? 1;

  const rawTotal = input.oneRepMax * percent;

  if (exercise.bodyweightLoaded) {
    if (input.bodyweight === undefined || input.bodyweight <= 0) {
      throw new Error('bodyweight is required for weighted body-weight exercises');
    }
    const added = rawTotal - input.bodyweight;
    const prescribed = Math.max(0, roundToStep(added, settings.roundTo));
    return {
      percent,
      totalLoad: input.bodyweight + prescribed,
      prescribedLoad: prescribed,
      belowBodyweight: added < 0,
    };
  }

  const total = roundToStep(rawTotal, settings.roundTo);
  return { percent, totalLoad: total, prescribedLoad: total, belowBodyweight: false };
}

/** Total load of a performed set (body weight + added for weighted body-weight lifts). */
export function totalLoadOf(
  exercise: Pick<ExerciseLoadProfile, 'bodyweightLoaded'>,
  liftedLoad: number,
  bodyweight?: number,
): number {
  if (!exercise.bodyweightLoaded) return liftedLoad;
  if (bodyweight === undefined) throw new Error('bodyweight is required');
  return bodyweight + liftedLoad;
}
