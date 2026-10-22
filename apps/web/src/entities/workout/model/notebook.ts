import { lastTime as lastOf, type Readiness } from '@athletic/core';
import type { ExerciseDto, LastTimeDto, PlannedExerciseDto, TodayDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { formatKg, parseDecimal } from '@/shared/lib';
import type { SetEntry } from './entry';

/**
 * The workout as the notebook holds it (task 020, SPEC notebook T1–T6): the planned exercises
 * and any added ones, in the order they are done, each with its sets as entered. Pure functions
 * below change it; the widget keeps it in state and the draft on the device.
 */

export interface NotebookSet extends SetEntry {
  /** Rest before this set, as the timer counted it; null when not timed. */
  restSeconds: number | null;
}

export interface NotebookExercise {
  /** Stable key for React and drag and drop. */
  key: string;
  /** The planned slot it is done in (template or own); null = added during the workout. */
  slotId: string | null;
  exercise: ExerciseDto;
  sets: NotebookSet[];
  /** Left out: shown as a line with "Вернуть", not sent. */
  removed: boolean;
  /** "В прошлый раз" for this exercise, if known. */
  lastTime: LastTimeDto | null;
}

export interface Notebook {
  /** Idempotency key of the workout (task 007), kept with the draft. */
  clientId: string;
  readiness: Readiness | null;
  notes: string;
  exercises: NotebookExercise[];
}

let next = 0;
const newKey = () => `ex-${String(Date.now())}-${String(++next)}`;

const emptySet = (reps = 0): NotebookSet => ({ load: '', reps, done: false, restSeconds: null });

/** Sets of an exercise in a slot: the plan's weight (only for the planned exercise) and reps. */
function setsFor(planned: PlannedExerciseDto, exercise: ExerciseDto): NotebookSet[] {
  const withLoad =
    exercise.id === planned.exercise.id &&
    planned.prescribedLoad !== null &&
    planned.prescribedLoad !== undefined;
  return Array.from({ length: planned.sets }, () => ({
    // Shown as typed: a comma in ru / kk (parseDecimal reads both).
    load: withLoad ? formatKg(planned.prescribedLoad!, currentLocale()) : '',
    reps: planned.repsMin ?? 0,
    done: false,
    restSeconds: null,
  }));
}

/**
 * A fresh notebook: the session's plan — of the programme, or of «моя тренировка» run on its
 * own (task 038) — or empty for a free workout.
 */
export function notebookOf(plan: Pick<TodayDto, 'exercises'> | null, clientId: string): Notebook {
  return {
    clientId,
    readiness: null,
    notes: '',
    exercises: (plan?.exercises ?? []).map((p) => ({
      key: newKey(),
      slotId: p.sessionExerciseId,
      exercise: p.exercise,
      sets: setsFor(p, p.exercise),
      removed: false,
      lastTime: p.lastTime ?? null,
    })),
  };
}

const change = (
  nb: Notebook,
  key: string,
  fn: (e: NotebookExercise) => NotebookExercise,
): Notebook => ({ ...nb, exercises: nb.exercises.map((e) => (e.key === key ? fn(e) : e)) });

/** "+ подход": the weight and reps of the last set (T2). */
export const addSet = (nb: Notebook, key: string): Notebook =>
  change(nb, key, (e) => {
    const last = e.sets.at(-1);
    return {
      ...e,
      sets: [...e.sets, last ? { ...last, done: false, restSeconds: null } : emptySet()],
    };
  });

/** Removes one set (any of them). */
export const removeSet = (nb: Notebook, key: string, index: number): Notebook =>
  change(nb, key, (e) => ({ ...e, sets: e.sets.filter((_, i) => i !== index) }));

/** Changes a set by an updater (the set row's edits). */
export const updateSet = (
  nb: Notebook,
  key: string,
  index: number,
  update: (s: NotebookSet) => NotebookSet,
): Notebook =>
  change(nb, key, (e) => ({ ...e, sets: e.sets.map((s, i) => (i === index ? update(s) : s)) }));

/**
 * The tick of a set: done or not. A set ticked with no weight takes last time's set with the same
 * number (or its last one) — the plan's own weight is already in the field (T1). `rest` goes with
 * the set when it is ticked.
 */
export const toggleSet = (
  nb: Notebook,
  key: string,
  index: number,
  rest: number | null,
): Notebook =>
  change(nb, key, (e) => ({
    ...e,
    sets: e.sets.map((s, i) => {
      if (i !== index) return s;
      if (s.done) return { ...s, done: false, restSeconds: null };
      const last = e.lastTime ? lastOf(e.lastTime.sets, index) : null;
      // Only what the plan has not given: the weight, and the reps when there are none.
      const fill =
        s.load.trim() === '' && last
          ? { load: formatKg(last.load, currentLocale()), reps: s.reps > 0 ? s.reps : last.reps }
          : {};
      return { ...s, ...fill, done: true, restSeconds: rest };
    }),
  }));

/**
 * Another exercise in the place (T3): the sets and reps stay, the weight is the plan's only for
 * the planned exercise. Its "в прошлый раз" comes with it.
 */
export const replaceExercise = (
  nb: Notebook,
  key: string,
  exercise: ExerciseDto,
  planned: PlannedExerciseDto | null,
  lastTime: LastTimeDto | null,
): Notebook =>
  change(nb, key, (e) => {
    const planLoad =
      planned &&
      exercise.id === planned.exercise.id &&
      planned.prescribedLoad !== null &&
      planned.prescribedLoad !== undefined
        ? formatKg(planned.prescribedLoad, currentLocale())
        : '';
    return {
      ...e,
      exercise,
      lastTime,
      sets: e.sets.map((s) => ({ ...s, load: s.done ? s.load : planLoad })),
    };
  });

/** "Убрать" / "Вернуть" (T3). */
export const setRemoved = (nb: Notebook, key: string, removed: boolean): Notebook =>
  change(nb, key, (e) => ({ ...e, removed }));

/** "Выше" / "Ниже". */
export function move(nb: Notebook, key: string, delta: -1 | 1): Notebook {
  const from = nb.exercises.findIndex((e) => e.key === key);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= nb.exercises.length) return nb;
  const exercises = [...nb.exercises];
  const [moved] = exercises.splice(from, 1);
  exercises.splice(to, 0, moved);
  return { ...nb, exercises };
}

/** Dragged from one place to another. */
export function reorder(nb: Notebook, fromKey: string, toKey: string): Notebook {
  const from = nb.exercises.findIndex((e) => e.key === fromKey);
  const to = nb.exercises.findIndex((e) => e.key === toKey);
  if (from < 0 || to < 0 || from === to) return nb;
  const exercises = [...nb.exercises];
  const [moved] = exercises.splice(from, 1);
  exercises.splice(to, 0, moved);
  return { ...nb, exercises };
}

/** "+ упражнение": at the end, no plan; as many empty sets as last time (or three). */
export const addExercise = (
  nb: Notebook,
  exercise: ExerciseDto,
  lastTime: LastTimeDto | null,
): Notebook => ({
  ...nb,
  exercises: [
    ...nb.exercises,
    {
      key: newKey(),
      slotId: null,
      exercise,
      sets: Array.from({ length: lastTime?.sets.length || 3 }, () => emptySet()),
      removed: false,
      lastTime,
    },
  ],
});

/** Did anything happen yet (worth a draft and "Продолжить тренировку?")? */
export const isTouched = (nb: Notebook, fresh: Notebook): boolean =>
  JSON.stringify({ ...nb, exercises: nb.exercises.map(({ key: _k, ...e }) => e) }) !==
  JSON.stringify({ ...fresh, exercises: fresh.exercises.map(({ key: _k, ...e }) => e) });

/**
 * The exercises as POST /me/workouts takes them: in the order done, without the removed ones,
 * the ticked sets only; an exercise with none is left out (task 016).
 */
export function workoutExercises(nb: Notebook) {
  return nb.exercises
    .filter((e) => !e.removed)
    .map((e) => ({
      ...(e.slotId !== null && { sessionExerciseId: e.slotId }),
      exerciseId: e.exercise.id,
      sets: e.sets
        .filter((s) => s.done)
        .map((s) => ({
          load: parseDecimal(s.load) || 0,
          reps: s.reps,
          ...(s.restSeconds !== null && { restSeconds: s.restSeconds }),
        })),
    }))
    .filter((e) => e.sets.length > 0);
}
