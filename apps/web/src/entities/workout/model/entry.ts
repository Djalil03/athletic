import type { PlannedExerciseDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { formatKg } from '@/shared/lib';

/** What the user has entered for one set of the workout in progress. */
export interface SetEntry {
  load: string;
  reps: number;
  done: boolean;
}

/** One planned exercise as it is being logged (possibly swapped to an alternative). */
export interface ExerciseEntry {
  exerciseId: string;
  sets: SetEntry[];
}

/**
 * Sets prefilled from the plan: the prescribed load (only for the planned exercise), min reps.
 * An own slot has no reps in the plan: last time's, set by set, or none.
 */
export function initialEntry(p: PlannedExerciseDto, exerciseId = p.exercise.id): ExerciseEntry {
  const planned =
    exerciseId === p.exercise.id && p.prescribedLoad !== null && p.prescribedLoad !== undefined;
  return {
    exerciseId,
    sets: Array.from({ length: p.sets }, (_, i) => ({
      // Shown as typed: a comma in ru / kk (parseDecimal reads both).
      load: planned ? formatKg(p.prescribedLoad!, currentLocale()) : '',
      reps: p.repsMin ?? p.lastTime?.sets[i]?.reps ?? p.lastTime?.sets.at(-1)?.reps ?? 0,
      done: false,
    })),
  };
}
