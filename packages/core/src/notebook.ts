/** Small rules of the notebook (task 014, SPEC notebook T1, T4). */

export interface RestSettings {
  /** Shorter is a tap by mistake. */
  minSeconds: number;
  /** Longer is a break, not rest between sets. */
  maxSeconds: number;
}

export const DEFAULT_REST_SETTINGS: RestSettings = {
  minSeconds: 15,
  maxSeconds: 900,
};

/** The rest to keep with a set: whole seconds within the bounds, otherwise none. */
export function restToStore(
  seconds: number | null | undefined,
  settings: Partial<RestSettings> = {},
): number | null {
  const { minSeconds, maxSeconds } = { ...DEFAULT_REST_SETTINGS, ...settings };
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return null;
  const whole = Math.round(seconds);
  return whole >= minSeconds && whole <= maxSeconds ? whole : null;
}

/**
 * "В прошлый раз" for a set: the set with the same number in the last workout with this
 * exercise; if it had fewer sets, its last one; null without a last workout.
 */
export function lastTime<T>(history: readonly T[], setIndex: number): T | null {
  return history[setIndex] ?? history.at(-1) ?? null;
}

export type SetsVerdict =
  { kind: 'plan' } | { kind: 'short'; reps: number } | { kind: 'over'; reps: number };

/**
 * The notebook's line under an exercise (SPEC notebook T1): "по плану", "недобор N" or "сверх
 * плана +N", from the reps of the sets ticked so far. Short: reps under the lower bound of the
 * planned sets. Over: reps above the upper bound, plus the reps of sets beyond the plan. Null
 * before the first ticked set.
 */
export function setsVerdict(
  planned: { sets: number; repsMin: number; repsMax: number },
  sets: readonly { reps: number; done: boolean }[],
): SetsVerdict | null {
  if (!sets.some((s) => s.done)) return null;
  let short = 0;
  let over = 0;
  sets.forEach((s, i) => {
    if (!s.done) return;
    if (i >= planned.sets) {
      over += s.reps;
      return;
    }
    short += Math.max(0, planned.repsMin - s.reps);
    over += Math.max(0, s.reps - planned.repsMax);
  });
  if (short > 0) return { kind: 'short', reps: short };
  if (over > 0) return { kind: 'over', reps: over };
  return { kind: 'plan' };
}
