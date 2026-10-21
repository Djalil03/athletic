import type { QueryClient } from '@tanstack/react-query';
import {
  ApiError,
  getGetCycleReviewQueryKey,
  getGetOneRepMaxHistoryQueryKey,
  getGetTodayQueryKey,
  getListOneRepMaxesQueryKey,
  getListProgressExercisesQueryKey,
  getListWorkoutsQueryKey,
} from '@/shared/api';

/**
 * A corrected or deleted workout changes Today (the week strip, the weights), the progress screen
 * (feed, 1RM history) and the facts of the wave review (task 022).
 */
export const refreshAfterEdit = (qc: QueryClient) =>
  Promise.all(
    [
      getGetTodayQueryKey(),
      getListWorkoutsQueryKey(),
      getListProgressExercisesQueryKey(),
      getGetOneRepMaxHistoryQueryKey(),
      getListOneRepMaxesQueryKey(),
      getGetCycleReviewQueryKey(),
    ].map((queryKey) => qc.invalidateQueries({ queryKey })),
  );

/** The block closed between opening and saving (another tab, the review): nothing to correct. */
export const isLocked = (error: unknown) =>
  error instanceof ApiError && error.message === 'workout_locked';
