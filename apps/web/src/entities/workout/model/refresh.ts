import type { QueryClient } from '@tanstack/react-query';
import {
  getGetCalendarQueryKey,
  getGetCycleReviewQueryKey,
  getGetOneRepMaxHistoryQueryKey,
  getGetSummaryQueryKey,
  getGetTodayQueryKey,
  getListOneRepMaxesQueryKey,
  getListProgressExercisesQueryKey,
  getListWorkoutsQueryKey,
} from '@/shared/api';

/**
 * Everything a saved, corrected or deleted workout makes stale (task 061), in one place: Today
 * (the week strip, the weights), «За месяц» and the calendar of the week, the progress screen
 * (feed, 1RM history) and the facts of the wave review. A query not on screen is only marked and
 * fetched when it is next shown.
 */
export const refreshAfterWorkoutChange = (qc: QueryClient) =>
  Promise.all(
    [
      getGetTodayQueryKey(),
      getGetSummaryQueryKey(),
      getGetCalendarQueryKey(),
      getListWorkoutsQueryKey(),
      getListProgressExercisesQueryKey(),
      getGetOneRepMaxHistoryQueryKey(),
      getListOneRepMaxesQueryKey(),
      getGetCycleReviewQueryKey(),
    ].map((queryKey) => qc.invalidateQueries({ queryKey })),
  );
