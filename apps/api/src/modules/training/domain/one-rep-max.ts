import {
  bestOneRepMax,
  estimateOneRepMax,
  evaluateSession,
  nextOneRepMax,
  totalLoadOf,
  type ExerciseLoadProfile,
  type PerformedSet,
  type PlannedExercise,
  type SessionOutcome,
} from '@athletic/core';
import { BodyweightRequiredError, RepsOutOfRangeError } from './errors.js';

export type ResultOutcome = SessionOutcome | 'firstSession';

export interface OneRepMaxChange {
  outcome: ResultOutcome;
  missedReps: number;
  before: number | null;
  after: number | null;
  /** Whether the stored value has to be written. */
  changed: boolean;
}

/**
 * The estimated one-rep max (total load: body weight included for weighted pull-ups / dips).
 * The single place that decides whether it is set, raised, kept or lowered.
 */
export const OneRepMax = {
  /** Stored and shown to 0.1 kg. */
  round(kg: number): number {
    return Math.round(kg * 10) / 10;
  },

  /** From a recent hard set (load × reps to failure); no max attempt needed. */
  fromRecentSet(
    exercise: Pick<ExerciseLoadProfile, 'bodyweightLoaded'>,
    set: { load: number; reps: number },
    bodyweight: number | null,
  ): number {
    if (set.reps < 1 || set.reps > 20) throw new RepsOutOfRangeError();
    if (exercise.bodyweightLoaded && bodyweight === null) throw new BodyweightRequiredError();
    const total = totalLoadOf(exercise, set.load, bodyweight ?? undefined);
    return OneRepMax.round(estimateOneRepMax(total, set.reps));
  },

  /**
   * After a session. No 1RM yet: the performed sets define it — "see what the person can do".
   * Swapped, or the plan had no 1RM: the weight was picked by eye, not prescribed, so an existing
   * 1RM only goes up (to what the sets showed), never down. Otherwise core's rules: all done →
   * +2 %, near miss → same, bigger miss → what was shown; a deload never changes it.
   */
  afterSession(args: {
    current: number | null;
    planned: Pick<PlannedExercise, 'sets' | 'repsMin' | 'deload'> & { needsOneRepMax: boolean };
    swapped: boolean;
    performed: readonly PerformedSet[];
  }): OneRepMaxChange {
    const { current, planned, swapped, performed } = args;

    if (current === null || planned.needsOneRepMax || swapped) {
      const shown = OneRepMax.round(bestOneRepMax(performed));
      const after = current === null ? (shown > 0 ? shown : null) : Math.max(current, shown);
      return {
        outcome: 'firstSession',
        missedReps: 0,
        before: current,
        after,
        changed: after !== null && after !== current,
      };
    }

    const evaluation = evaluateSession(
      planned,
      performed.map((s) => s.reps),
    );
    const after = OneRepMax.round(
      nextOneRepMax(current, evaluation, performed, { deload: planned.deload }),
    );
    return {
      outcome: evaluation.outcome,
      missedReps: evaluation.missedReps,
      before: current,
      after,
      changed: after !== current,
    };
  },
};
