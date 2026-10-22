import { bestOneRepMax } from './strength';

/**
 * "Моя история" on the exercise card (task 025, SPEC exercise-catalog 7): the last time, the best
 * estimated 1RM over every set ever done, and a point per workout for the mini chart. The same
 * numbers are needed by the web and by Flutter, so they are computed here.
 */

export interface HistorySet {
  /** On the bar / belt. */
  load: number;
  /** Body weight included for weighted pull-ups and dips. */
  totalLoad: number;
  reps: number;
}

export interface HistoryWorkout {
  /** Local date, YYYY-MM-DD. */
  performedOn: string;
  sets: readonly HistorySet[];
}

export interface ExerciseHistory {
  last: HistoryWorkout | null;
  /** Best e1RM (mean of the formulas, from the total load); null without a set that counts. */
  bestOneRepMax: number | null;
  /** Oldest first; the workouts whose sets give an e1RM. */
  points: { performedOn: string; oneRepMax: number }[];
}

export const DEFAULT_EXERCISE_HISTORY_SETTINGS = {
  /** Points on the mini chart. */
  points: 30,
};

/** `workouts` in any order; the newest one is "last time". */
export function exerciseHistory(
  workouts: readonly HistoryWorkout[],
  settings = DEFAULT_EXERCISE_HISTORY_SETTINGS,
): ExerciseHistory {
  const byDate = [...workouts].sort((a, b) => a.performedOn.localeCompare(b.performedOn));
  const points = byDate
    .map((w) => ({
      performedOn: w.performedOn,
      oneRepMax: bestOneRepMax(w.sets.map((s) => ({ load: s.totalLoad, reps: s.reps }))),
    }))
    .filter((p) => p.oneRepMax > 0);
  const best = points.reduce((m, p) => Math.max(m, p.oneRepMax), 0);
  return {
    last: byDate.at(-1) ?? null,
    bestOneRepMax: best > 0 ? best : null,
    points: points.slice(-settings.points),
  };
}
