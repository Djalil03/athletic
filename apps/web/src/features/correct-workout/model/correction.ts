import type { EditWorkoutDto, WorkoutHistoryItemDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { formatKg, parseDecimal } from '@/shared/lib';

/**
 * A saved workout as the notebook corrects it (task 022, SPEC notebook E1): the same exercises
 * and sets, only weights, reps and the note change. Weights are kept as typed, like in the notebook.
 */

export interface CorrectionSet {
  /** The set_logs row, sent back with the new values. */
  id: string;
  load: string;
  reps: number;
  restSeconds: number | null;
}

export interface CorrectionExercise {
  exerciseId: string;
  name: string;
  bodyweightLoaded: boolean;
  sets: CorrectionSet[];
}

export interface Correction {
  notes: string;
  exercises: CorrectionExercise[];
}

/** The API's limit for a weight, as in logging. */
const LOAD_MAX = 1000;

export function correctionOf(workout: WorkoutHistoryItemDto): Correction {
  const locale = currentLocale();
  return {
    notes: workout.notes ?? '',
    exercises: workout.exercises.map((e) => ({
      exerciseId: e.exerciseId,
      name: e.name,
      bodyweightLoaded: e.bodyweightLoaded,
      sets: e.sets.map((s) => ({
        id: s.id,
        load: formatKg(s.load, locale),
        reps: s.reps,
        restSeconds: s.restSeconds ?? null,
      })),
    })),
  };
}

export function updateCorrectionSet(
  c: Correction,
  exercise: number,
  set: number,
  update: (s: CorrectionSet) => CorrectionSet,
): Correction {
  return {
    ...c,
    exercises: c.exercises.map((e, i) =>
      i === exercise ? { ...e, sets: e.sets.map((s, j) => (j === set ? update(s) : s)) } : e,
    ),
  };
}

/** A typed weight the API takes; an empty field is 0, like an unweighted pull-up. */
const loadOf = (typed: string) => (typed.trim() === '' ? 0 : parseDecimal(typed));
export const isValidLoad = (typed: string) => {
  const load = loadOf(typed);
  return !Number.isNaN(load) && load >= 0 && load <= LOAD_MAX;
};

/** PATCH /me/workouts/:id: every set with its values, and the note (empty clears it). */
export function toEditBody(c: Correction): EditWorkoutDto {
  const notes = c.notes.trim();
  return {
    sets: c.exercises.flatMap((e) =>
      e.sets.map((s) => ({ setLogId: s.id, load: loadOf(s.load), reps: s.reps })),
    ),
    notes: notes === '' ? null : notes,
  };
}
