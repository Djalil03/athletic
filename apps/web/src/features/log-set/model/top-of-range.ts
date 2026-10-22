import type { SetEntry } from '@/entities/workout';

export type TopOfRange = { kind: 'top' } | { kind: 'short'; reps: number };

/**
 * Double progression in the notebook (task 036): how far the worst ticked set is from the top of
 * the range — «до верха: +2» — or «верх диапазона» once every planned set is ticked at the top
 * (the server raises the weight then). Nothing before a set is ticked.
 */
export function topOfRange(
  plan: { sets: number; repsMax: number },
  sets: readonly SetEntry[],
): TopOfRange | null {
  const done = sets.filter((s) => s.done);
  if (done.length === 0) return null;
  const worst = Math.min(...done.map((s) => s.reps));
  if (worst < plan.repsMax) return { kind: 'short', reps: plan.repsMax - worst };
  // At the top so far: «верх диапазона» once the planned sets are all there.
  return done.length >= plan.sets ? { kind: 'top' } : null;
}
