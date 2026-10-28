import { loadStep, type StepExercise } from '@athletic/core';
import { useGetMe } from '@/shared/api';

/** The weight step of the exercise (task 031): by equipment, dumbbells by the profile's step. */
export function useLoadStep(exercise: StepExercise): number {
  const me = useGetMe({ query: { staleTime: 5 * 60_000 } });
  return loadStep(exercise, { dumbbellStep: me.data?.dumbbellStep ?? 2 });
}
