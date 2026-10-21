/**
 * One-rep-max estimation and the inverse (how much of 1RM a person can lift for N reps).
 *
 * Single formulas disagree depending on fibre type and build, so we average three
 * well-known ones: Epley, Brzycki and Lombardi.
 */

export const MAX_FORMULA_REPS = 20;

const epley = (reps: number) => 1 + reps / 30;
const brzycki = (reps: number) => 36 / (37 - reps);
const lombardi = (reps: number) => Math.pow(reps, 0.1);

function assertReps(reps: number): void {
  if (!Number.isFinite(reps) || reps < 1) {
    throw new RangeError(`reps must be >= 1, got ${String(reps)}`);
  }
  if (reps > MAX_FORMULA_REPS) {
    throw new RangeError(
      `reps above ${String(MAX_FORMULA_REPS)} are too unreliable for 1RM formulas`,
    );
  }
}

/** Multiplier m such that 1RM ≈ load × m for a set of `reps` taken to failure. */
export function oneRepMaxFactor(reps: number): number {
  assertReps(reps);
  if (reps === 1) return 1;
  return (epley(reps) + brzycki(reps) + lombardi(reps)) / 3;
}

/** Estimated 1RM from a set of `reps` with `load` (total load, kg), taken to failure. */
export function estimateOneRepMax(load: number, reps: number): number {
  if (load <= 0) return 0;
  return load * oneRepMaxFactor(reps);
}

/**
 * Share of 1RM (0..1) a person can lift for `reps` reps to failure.
 * Exact inverse of `oneRepMaxFactor`, so planning and re-estimating stay consistent.
 */
export function percentOfOneRepMax(reps: number): number {
  return 1 / oneRepMaxFactor(reps);
}

export interface PerformedSet {
  /** Total load in kg (body weight included for weighted pull-ups/dips). */
  load: number;
  reps: number;
}

/** Best e1RM among performed sets. Sets with 0 reps or reps above the formula limit are ignored. */
export function bestOneRepMax(sets: readonly PerformedSet[]): number {
  let best = 0;
  for (const s of sets) {
    if (s.reps < 1 || s.reps > MAX_FORMULA_REPS) continue;
    best = Math.max(best, estimateOneRepMax(s.load, s.reps));
  }
  return best;
}
