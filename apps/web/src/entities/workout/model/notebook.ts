import {
  bestOneRepMax,
  isPersonalRecord,
  lastTime as lastOf,
  needsWeight,
  type Readiness,
} from '@athletic/core';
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

/** A warm-up set (W6): before the work, counted for nothing; its share of the working weight. */
export interface WarmupNotebookSet extends SetEntry {
  percent: number;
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
  /** The rest target chosen in «⋯» for this workout, seconds (task 050); else the plan's. */
  restTarget?: number;
  /** Warm-up sets before the work (task 051); none in drafts from before it. */
  warmup?: WarmupNotebookSet[];
}

export interface Notebook {
  /** Idempotency key of the workout (task 007), kept with the draft. */
  clientId: string;
  readiness: Readiness | null;
  notes: string;
  /** When it was opened (ISO): the duration of the workout (task 048). Old drafts have none. */
  startedAt?: string;
  exercises: NotebookExercise[];
  /** The rest running after a set (task 058), kept with the draft: a reload brings the bar back. */
  rest?: { exerciseKey: string; index: number; since: number };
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
    startedAt: new Date().toISOString(),
    exercises: (plan?.exercises ?? []).map((p) => ({
      key: newKey(),
      slotId: p.sessionExerciseId,
      exercise: p.exercise,
      sets: setsFor(p, p.exercise),
      removed: false,
      lastTime: p.lastTime ?? null,
      // The plan's own warm-up (the first compound lift on iron, W6).
      warmup: warmupOf(p.autoWarmup ?? null),
    })),
  };
}

/** Warm-up sets as the notebook holds them, weights as typed (a comma in ru / kk). */
export const warmupOf = (
  sets: readonly { load: number; reps: number; percent: number }[] | null,
): WarmupNotebookSet[] =>
  (sets ?? []).map((w) => ({
    load: formatKg(w.load, currentLocale()),
    reps: w.reps,
    percent: w.percent,
    done: false,
  }));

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
      return ticked(e, s, i, rest);
    }),
  }));

/** What a tick fills in: the weight of last time's set when there is none, and its reps if 0. */
function filled(e: NotebookExercise, s: NotebookSet, index: number): NotebookSet {
  const last = e.lastTime ? lastOf(e.lastTime.sets, index) : null;
  return s.load.trim() === '' && last
    ? { ...s, load: formatKg(last.load, currentLocale()), reps: s.reps > 0 ? s.reps : last.reps }
    : s;
}

/** What a tick still lacks (task 061): a weight that must be typed, or a rep. */
export type TickBlock = 'load' | 'reps';

/**
 * Can this set be ticked as it is (task 061)? With nothing typed a bar, dumbbell or machine has
 * no weight, not 0 kg; pull-ups and dips ask too, and «Без веса» is the answer. A set of 0 reps
 * was not done. Bodyweight work with no weight needs none. Null: it can.
 */
export function tickBlock(e: NotebookExercise, s: NotebookSet, index: number): TickBlock | null {
  const set = filled(e, s, index);
  const askLoad = needsWeight(e.exercise) || e.exercise.bodyweightLoaded;
  if (askLoad && set.load.trim() === '') return 'load';
  if (set.reps < 1) return 'reps';
  return null;
}

/** The first set not ticked that cannot be, with what it lacks; null when all can. */
export function firstBlocked(e: NotebookExercise): { index: number; block: TickBlock } | null {
  for (const [index, s] of e.sets.entries()) {
    if (s.done) continue;
    const block = tickBlock(e, s, index);
    if (block) return { index, block };
  }
  return null;
}

/** A set ticked: what the plan has not given — the weight, and the reps when there are none. */
function ticked(e: NotebookExercise, s: NotebookSet, index: number, rest: number | null) {
  return { ...filled(e, s, index), done: true, restSeconds: rest };
}

/**
 * «Всё по плану» (SPEC app-v2 W2): every set not ticked yet, ticked as it stands — the plan's
 * weight and reps are already in it. No rest is timed for them. A set that lacks a weight or reps
 * stays as it is (task 061): the notebook asks for it.
 */
export const tickAll = (nb: Notebook, key: string): Notebook =>
  change(nb, key, (e) => ({
    ...e,
    sets: e.sets.map((s, i) => (s.done || tickBlock(e, s, i) ? s : ticked(e, s, i, null))),
    // The warm-up too: it was done before the work (W6).
    warmup: e.warmup?.map((w) => ({ ...w, done: true })),
  }));

/** The sets after `index` not ticked yet whose weight is not `load` (W5): where it would go. */
export const carryTargets = (e: NotebookExercise, index: number, load: string): number[] =>
  e.sets.flatMap((s, i) => (i > index && !s.done && s.load !== load ? [i] : []));

/** A new weight goes on to the sets below not ticked yet (W5); the reps stay as they are. */
export const carryLoad = (nb: Notebook, key: string, index: number, load: string): Notebook =>
  change(nb, key, (e) => ({
    ...e,
    sets: e.sets.map((s, i) => (i > index && !s.done ? { ...s, load } : s)),
  }));

/** «2/3»: sets ticked of all. */
export const progressOf = (e: NotebookExercise) => ({
  done: e.sets.filter((s) => s.done).length,
  total: e.sets.length,
});

/** Every set ticked (an exercise with none is not done). */
export const isComplete = (e: NotebookExercise): boolean =>
  e.sets.length > 0 && e.sets.every((s) => s.done);

/** The exercise to do now: the first one, not left out, with a set to tick. */
export const currentOf = (nb: Notebook): string | null =>
  nb.exercises.find((e) => !e.removed && e.sets.some((s) => !s.done))?.key ?? null;

/**
 * The ticked sets in a line (W2): «3 × 50 × 12» when they are all alike, «50 × 12, 11, 10» at one
 * weight, otherwise each «50 × 12 · 45 × 10». Pull-ups and dips show the added weight with «+».
 */
export function setsLine(e: NotebookExercise, locale: string): string {
  const done = e.sets.filter((s) => s.done);
  const kg = (load: string) => {
    const v = parseDecimal(load) || 0;
    return `${e.exercise.bodyweightLoaded && v > 0 ? '+' : ''}${formatKg(v, locale)}`;
  };
  if (done.length === 0) return '';
  const loads = new Set(done.map((s) => kg(s.load)));
  const reps = new Set(done.map((s) => s.reps));
  if (loads.size === 1 && reps.size === 1)
    return `${String(done.length)} × ${kg(done[0].load)} × ${String(done[0].reps)}`;
  if (loads.size === 1) return `${kg(done[0].load)} × ${done.map((s) => s.reps).join(', ')}`;
  return done.map((s) => `${kg(s.load)} × ${String(s.reps)}`).join(' · ');
}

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
      warmup: [],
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
  return (
    nb.exercises
      .filter((e) => !e.removed)
      .map((e) => ({
        ...(e.slotId !== null && { sessionExerciseId: e.slotId }),
        exerciseId: e.exercise.id,
        sets: [
          ...(e.warmup ?? [])
            .filter((w) => w.done)
            .map((w) => ({
              load: parseDecimal(w.load) || 0,
              reps: w.reps,
              kind: 'warmup' as const,
            })),
          ...e.sets
            .filter((s) => s.done)
            .map((s) => ({
              load: parseDecimal(s.load) || 0,
              reps: s.reps,
              ...(s.restSeconds !== null && { restSeconds: s.restSeconds }),
            })),
        ],
        worked: e.sets.some((s) => s.done),
      }))
      // A warm-up alone is no exercise done (task 051).
      .filter((e) => e.worked)
      .map(({ worked: _worked, ...e }) => e)
  );
}

/** «Отдых: 2:00» in «⋯» (W7): for this workout only. */
export const setRestTarget = (nb: Notebook, key: string, seconds: number): Notebook =>
  change(nb, key, (e) => ({ ...e, restTarget: seconds }));

/**
 * A record so far (W8): the best 1RM estimate of the ticked sets, when it beats the best one of
 * the exercise before this workout (core isPersonalRecord); null otherwise, and with no history.
 * Pull-ups and dips count with the body weight. The server says the last word when it is logged.
 */
export function recordOf(
  e: NotebookExercise,
  bestBefore: number | null | undefined,
  bodyweight: number | null | undefined,
): number | null {
  if (bestBefore === null || bestBefore === undefined) return null;
  let best: number | null = null;
  for (const s of e.sets) {
    if (!s.done) continue;
    const load =
      (parseDecimal(s.load) || 0) + (e.exercise.bodyweightLoaded ? (bodyweight ?? 0) : 0);
    const set = { load, reps: s.reps };
    if (!isPersonalRecord(set, bestBefore)) continue;
    const value = bestOneRepMax([set]);
    if (best === null || value > best) best = value;
  }
  // Shown as the 1RM is: to 0,5 kg.
  return best === null ? null : Math.round(best * 2) / 2;
}

/**
 * After an exercise is done in «Фокус» (W3): the next one not done yet, in order after it and then
 * from the top; null when everything is done.
 */
export function nextUndone(nb: Notebook, key: string): string | null {
  const list = nb.exercises.filter((e) => !e.removed);
  const at = list.findIndex((e) => e.key === key);
  const ordered = [...list.slice(at + 1), ...list.slice(0, Math.max(0, at))];
  return ordered.find((e) => e.sets.some((s) => !s.done))?.key ?? null;
}

/** «Добавить разминку» / «Убрать разминку» (W6): these warm-up sets, or none. */
export const setWarmup = (
  nb: Notebook,
  key: string,
  sets: readonly { load: number; reps: number; percent: number }[],
): Notebook => change(nb, key, (e) => ({ ...e, warmup: warmupOf(sets) }));

/** A warm-up set ticked or not; no rest is timed for it (W6). */
export const toggleWarmup = (nb: Notebook, key: string, index: number): Notebook =>
  change(nb, key, (e) => ({
    ...e,
    warmup: (e.warmup ?? []).map((w, i) => (i === index ? { ...w, done: !w.done } : w)),
  }));
