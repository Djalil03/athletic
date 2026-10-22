import { isWeightRule, planExercise, planWeight, type SlotRule } from '@athletic/core';

/**
 * Sets × reps of a slot's rule in the first week, as the programme card shows them: "3 × 8–12",
 * "5 × 5". Core plans it — the same functions the server plans with — with a test 1RM: the shape
 * of a week does not depend on it.
 */
export function setsReps(rule: SlotRule | undefined): string | null {
  if (!rule) return null;
  if (isWeightRule(rule)) {
    const p = planWeight(rule, { slotLoad: null, exercise: { bodyweightLoaded: false } });
    return format(p.sets, p.repsMin, p.repsMax);
  }
  const p = planExercise(
    rule,
    { block: 0, week: 0 },
    {
      oneRepMax: 100,
      exercise: { bodyweightLoaded: false },
    },
  );
  return format(p.sets, p.repsMin, p.repsMax);
}

const format = (sets: number, min: number | null, max: number | null) =>
  min === null || max === null
    ? String(sets)
    : `${String(sets)} × ${min === max ? String(min) : `${String(min)}–${String(max)}`}`;

/** No 1RM asked at the start: every rule of the variant moves its own weight (031). */
export const startsWithoutOneRepMax = (
  sessions: readonly { exercises: readonly { rules: Record<string, unknown> }[] }[],
  variant: string,
): boolean =>
  sessions.every((s) =>
    s.exercises.every((e) => {
      const rule = e.rules[variant] as SlotRule | undefined;
      return !rule || rule.type === 'free' || isWeightRule(rule);
    }),
  );
