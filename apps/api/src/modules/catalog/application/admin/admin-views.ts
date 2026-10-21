import { LOCALES, type Locale } from '@athletic/core';
import type { Id } from '../../../../shared/kernel/index.js';
import type { Exercise } from '../../domain/exercise.js';
import type { Program } from '../../domain/program.js';

/** Catalogue items as the admin edits them: every language at once. */

export interface AdminExerciseView extends Exercise {
  /** Languages without a name. */
  missingLocales: Locale[];
}

export interface AdminProgramView extends Program {
  activeUsers: number;
  /** Languages missing the programme name or any session name. */
  missingLocales: Locale[];
}

const missing = (...sets: { locale: string; name: string }[][]): Locale[] =>
  LOCALES.filter((l) => sets.some((rows) => !rows.some((r) => r.locale === l && r.name)));

export const toAdminExercise = (e: Exercise): AdminExerciseView => ({
  ...e,
  missingLocales: missing(e.translations),
});

export const toAdminProgram = (p: Program, activeUsers: number): AdminProgramView => ({
  ...p,
  activeUsers,
  missingLocales: missing(p.translations, ...p.sessions.map((s) => s.translations)),
});

/** Every exercise id a draft refers to. */
export const draftExerciseIds = (d: {
  sessions: { exercises: { exerciseId: Id; alternativeIds: Id[] }[] }[];
}): Id[] =>
  d.sessions.flatMap((s) => s.exercises.flatMap((e) => [e.exerciseId, ...e.alternativeIds]));
