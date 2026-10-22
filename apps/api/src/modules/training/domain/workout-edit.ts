import { bestOneRepMax, evaluateSession, type PerformedSet } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import { OneRepMax, type ResultOutcome } from './one-rep-max.js';
import type { UserProgram } from './user-program.js';

/** How far back a free workout can be corrected when no programme runs (SPEC notebook E1). */
export const FREE_EDIT_DAYS = 28;

const addDays = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/**
 * Can a saved workout still be corrected or deleted (E1, E3)? A programme workout: of the
 * current block of the running programme, while that block has no wave review yet. A free one:
 * not before the current block began, or within the last 28 days without a programme.
 */
export function isEditable(
  workout: {
    kind: 'program' | 'free';
    userProgramId: Id | null;
    block: number | null;
    performedOn: string;
  },
  context: {
    active: UserProgram | null;
    /** The current block of the running programme already has a review. */
    reviewed: boolean;
    /** Local date the current block began (its first workout, or the programme's start). */
    blockStartedOn: string | null;
    today: string;
  },
): boolean {
  const { active } = context;
  if (workout.kind === 'free') {
    if (active?.isActive && context.blockStartedOn)
      return workout.performedOn >= context.blockStartedOn;
    return workout.performedOn >= addDays(context.today, -FREE_EDIT_DAYS);
  }
  return (
    active !== null &&
    active.isActive &&
    workout.userProgramId === active.id &&
    workout.block === active.position.block &&
    !context.reviewed
  );
}

export interface StoredResult {
  outcome: ResultOutcome;
  missedReps: number;
  oneRepMaxBefore: number | null;
  oneRepMaxAfter: number | null;
  nextLoad: number | null;
  suggestion: 'increase' | 'hold' | 'rollback' | 'start' | null;
}

/**
 * A slot's result after its sets were corrected (E2): the outcome and the reps short from the
 * plan as it was; a session that set the 1RM by its sets (`setByIt`, a history point of this
 * workout) sets it again from the corrected ones — as on the day: only up from a 1RM the exercise
 * had before, never down.
 */
export function correctedResult(
  result: StoredResult,
  planned: { sets: number; repsMin: number | null },
  performed: readonly PerformedSet[],
  setByIt: boolean,
): StoredResult {
  if (result.outcome === 'firstSession') {
    if (!setByIt) return result;
    const shown = OneRepMax.round(bestOneRepMax(performed));
    const before = result.oneRepMaxBefore;
    const after = before === null ? (shown > 0 ? shown : null) : Math.max(before, shown);
    return { ...result, oneRepMaxAfter: after };
  }
  if (planned.repsMin === null) return result;
  const { outcome, missedReps } = evaluateSession(
    { sets: planned.sets, repsMin: planned.repsMin },
    performed.map((s) => s.reps),
  );
  // Inside a block the 1RM stays (009): a correction changes the facts, not the 1RM.
  return { ...result, outcome, missedReps };
}
