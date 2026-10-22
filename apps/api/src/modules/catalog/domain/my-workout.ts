import { parseRuleError, validateRule } from '@athletic/core';
import type { FieldError, Id } from '../../../shared/kernel/index.js';

/**
 * «Мои тренировки» and «моя программа» (task 037, SPEC programs 5): an athlete's own sessions,
 * kept as sessions of a container programme of theirs, and a programme made of them.
 */

/** The variant of one's own sessions and programmes: one method for the whole programme. */
export const OWN_VARIANT = 'main';
export const MY_WORKOUT_LIMITS = { exercises: 30, name: 80, programSessions: [1, 6] } as const;
/** «Диапазон повторений по умолчанию 8–12» (SPEC programs 5). */
export const DEFAULT_RANGE = { repsMin: 8, repsMax: 12 } as const;

export interface MyWorkoutExercise {
  /** The slot, when it already exists (its weight and history point at it). */
  id: Id | null;
  exerciseId: Id;
  sets: number;
  repsMin: number;
  repsMax: number;
}

export interface MyWorkoutDraft {
  name: string;
  exercises: MyWorkoutExercise[];
}

export interface MyWorkout extends MyWorkoutDraft {
  id: Id;
  exercises: (MyWorkoutExercise & { id: Id })[];
  /** Own programmes it is in (it cannot be deleted while it is). */
  inPrograms: number;
}

/** «Двойная прогрессия» or «Просто записывать» (no weight hints). */
export type MyProgramMethod = 'double' | 'none';

export interface MyProgramDraft {
  name: string;
  /** «Мои тренировки» in the order of the week. */
  sessionIds: Id[];
  method: MyProgramMethod;
}

/** Errors of a session draft by field path (the editor shows them at the field). */
export function validateMyWorkout(
  d: MyWorkoutDraft,
  ctx: { exerciseIds: ReadonlySet<Id>; slotIds: ReadonlySet<Id> },
): FieldError[] {
  const errors: FieldError[] = [];
  const name = d.name.trim();
  if (!name) errors.push({ path: 'name', code: 'required' });
  else if (name.length > MY_WORKOUT_LIMITS.name) errors.push({ path: 'name', code: 'too_long' });
  if (d.exercises.length === 0) errors.push({ path: 'exercises', code: 'empty' });
  if (d.exercises.length > MY_WORKOUT_LIMITS.exercises)
    errors.push({ path: 'exercises', code: 'too_many' });
  const seen = new Set<Id>();
  d.exercises.forEach((e, i) => {
    const p = `exercises.${String(i)}`;
    if (!ctx.exerciseIds.has(e.exerciseId))
      errors.push({ path: `${p}.exerciseId`, code: 'unknown_exercise' });
    if (e.id !== null) {
      if (!ctx.slotIds.has(e.id) || seen.has(e.id)) errors.push({ path: p, code: 'unknown_slot' });
      seen.add(e.id);
    }
    for (const err of validateRule({ type: 'double', ...e })) {
      const { path, code } = parseRuleError(err);
      errors.push({ path: path ? `${p}.${path}` : p, code });
    }
  });
  return errors;
}

/** Errors of an own programme: a name and 1–6 of one's own sessions, each once. */
export function validateMyProgram(d: MyProgramDraft, ownSessionIds: ReadonlySet<Id>): FieldError[] {
  const errors: FieldError[] = [];
  if (!d.name.trim()) errors.push({ path: 'name', code: 'required' });
  const [min, max] = MY_WORKOUT_LIMITS.programSessions;
  if (d.sessionIds.length < min || d.sessionIds.length > max)
    errors.push({ path: 'sessionIds', code: 'out_of_range' });
  d.sessionIds.forEach((id, i) => {
    if (!ownSessionIds.has(id))
      errors.push({ path: `sessionIds.${String(i)}`, code: 'unknown_session' });
    else if (d.sessionIds.indexOf(id) !== i)
      errors.push({ path: `sessionIds.${String(i)}`, code: 'duplicate' });
  });
  if (d.method !== 'double' && d.method !== 'none')
    errors.push({ path: 'method', code: 'invalid' });
  return errors;
}
