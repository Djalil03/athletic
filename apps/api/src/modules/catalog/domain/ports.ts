import type { Id } from '../../../shared/kernel/index.js';
import type { Exercise, ExerciseFilter } from './exercise.js';
import type { Program, ProgramCopy, ProgramHeader } from './program.js';

export interface ExerciseRepository {
  /** Shared exercises plus the user's own, ordered by slug. */
  listVisible(userId: Id, filter: ExerciseFilter): Promise<Exercise[]>;
  byIds(ids: readonly Id[]): Promise<Exercise[]>;
}

export interface ProgramRepository {
  /** Author and base programmes plus the user's custom ones, by tier then slug. */
  listVisible(userId: Id): Promise<(ProgramHeader & { sessionCount: number })[]>;
  /** By UUID or slug, only if visible to the user. */
  findVisible(userId: Id, idOrSlug: string): Promise<Program | null>;
  /** Regardless of owner (for programmes a user already runs). */
  findById(id: Id): Promise<Program | null>;
  insertCopy(copy: ProgramCopy): Promise<Id>;
}

export const EXERCISE_REPOSITORY = Symbol('ExerciseRepository');
export const PROGRAM_REPOSITORY = Symbol('ProgramRepository');
