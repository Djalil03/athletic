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
