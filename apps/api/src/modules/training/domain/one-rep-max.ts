import {
  bestOneRepMax,
  estimateOneRepMax,
  evaluateSession,
  totalLoadOf,
  type ExerciseLoadProfile,
  type PerformedSet,
  type PlannedExercise,
  type ProgressionMethod,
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
   * After a session (task 009, SPEC R2–R3): the 1RM follows the programme's progression method,
   * not each session.
   * - Accessory slots never change it.
   * - Sets of a slot with modifiers (a pause) say nothing about the 1RM.
   * - Main lift, no 1RM yet: the sets define it. Swapped, or the plan had no 1RM: the weight was
   *   picked by eye, so an existing 1RM only goes up (to what the sets showed), never down.
   * - Main lift otherwise: waveReview changes it only through the wave review after the block;
   *   none never. The outcome is still worked out — it is a fact for the review.
   */
  afterSession(args: {
    current: number | null;
    planned: Pick<PlannedExercise, 'sets' | 'repsMin'> & { needsOneRepMax: boolean };
    role: 'main' | 'accessory';
    /** The slot has modifiers (a pause). */
    modified: boolean;
    method: ProgressionMethod;
    swapped: boolean;
    performed: readonly PerformedSet[];
  }): OneRepMaxChange {
    const { current, planned, role, modified, method, swapped, performed } = args;
    const keep = (outcome: ResultOutcome, missedReps: number): OneRepMaxChange => ({
      outcome,
      missedReps,
      before: current,
      after: current,
      changed: false,
    });

    if (current === null || planned.needsOneRepMax || swapped) {
      if (role === 'accessory' || modified) return keep('firstSession', 0);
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

    const { outcome, missedReps } = evaluateSession(
      planned,
      performed.map((s) => s.reps),
    );
    if (role === 'accessory') return keep(outcome, missedReps);
    // A weight method (double, linear) has no 1RM to move: the slot's working weight does (032).
    switch (method.type) {
      case 'waveReview':
      case 'none':
      case 'double':
      case 'linear':
        return keep(outcome, missedReps);
    }
  },
};
