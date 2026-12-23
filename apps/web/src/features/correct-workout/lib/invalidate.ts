import { refreshAfterWorkoutChange } from '@/entities/workout';
import { ApiError } from '@/shared/api';

/** A corrected or deleted workout makes the same things stale as a saved one (task 061). */
export const refreshAfterEdit = refreshAfterWorkoutChange;

/** The block closed between opening and saving (another tab, the review): nothing to correct. */
export const isLocked = (error: unknown) =>
  error instanceof ApiError && error.message === 'workout_locked';
