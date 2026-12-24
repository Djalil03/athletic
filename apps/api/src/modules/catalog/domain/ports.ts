import type { Locale, TemplateSlot } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { Exercise, ExerciseDraft, ExerciseUsage, TranslationPatch } from './exercise.js';
import type { ExerciseHit, ExerciseSearch } from './exercise-search.js';
import type { MyProgramDraft, MyWorkout, MyWorkoutDraft } from './my-workout.js';
import type { UserExercise } from './own-exercise.js';
import type { ProgramDraft, ProgramUsage } from './program-draft.js';
import type { Program, ProgramCopy, ProgramHeader } from './program.js';

export interface ExerciseRepository {
  byIds(ids: readonly Id[]): Promise<Exercise[]>;
  /** Ranked as SPEC exercise-catalog S3 says; `more`: there is a next page. */
  search(
    userId: Id,
    locale: Locale,
    search: ExerciseSearch,
  ): Promise<{ hits: ExerciseHit[]; more: boolean }>;
  /** By id or slug: shared ones and the user's own, hidden ones too (history points at them). */
  findVisible(userId: Id, idOrSlug: string): Promise<Exercise | null>;

  // Editing the shared catalogue (admin)
  /** Shared exercises (no owner), ordered by slug. */
  listShared(): Promise<Exercise[]>;
  findShared(id: Id): Promise<Exercise | null>;
  slugTaken(slug: string): Promise<boolean>;
  /** Which of these ids exist (any owner). */
  existing(ids: readonly Id[]): Promise<Set<Id>>;
  create(draft: ExerciseDraft): Promise<Id>;
  /** Fields and translations replaced; the slug stays. */
  /** `expected`: the updatedAt the admin's form was opened with (task 063). */
  replace(id: Id, draft: Omit<ExerciseDraft, 'slug'>, expected?: Date): Promise<void>;
  /** Program names in `locale`. */
  usage(id: Id, locale: Locale): Promise<ExerciseUsage>;
  delete(id: Id): Promise<void>;

  /** One language of a shared exercise (task 029); false when it has no such translation. */
  updateTranslation(id: Id, locale: Locale, patch: TranslationPatch): Promise<boolean>;

  // An athlete's own exercises (task 028)
  /** Stored with the owner and source = user. */
  createOwn(ownerId: Id, draft: ExerciseDraft): Promise<Id>;
  findOwn(ownerId: Id, id: Id): Promise<Exercise | null>;
  setHidden(id: Id, hidden: boolean): Promise<void>;
  /** The closest shared exercise by name in any language, similarity from `min`. */
  similarShared(name: string, min: number): Promise<{ id: Id; slug: string; name: string } | null>;
  /** Every user-made exercise, newest first, with its author and use. */
  listUserMade(): Promise<UserExercise[]>;
  /** Shared from now on: no owner, ours; languages without a name get the author's as a draft. */
  publish(id: Id): Promise<void>;
}

export interface ProgramRepository {
  /**
   * Published author and base programmes (every one for the admin) plus the user's custom ones,
   * by tier then slug; filtered by the catalogue fields (task 033).
   */
  listVisible(
    userId: Id,
    options?: { admin?: boolean; goal?: string; level?: string; days?: number },
  ): Promise<(ProgramHeader & { sessionCount: number; slots: TemplateSlot[][] })[]>;
  /** By UUID or slug, only if visible to the user (unpublished ones to the admin only). */
  findVisible(userId: Id, idOrSlug: string, admin?: boolean): Promise<Program | null>;
  /** Regardless of owner (for programmes a user already runs). */
  findById(id: Id): Promise<Program | null>;
  /** A shared programme by UUID or slug, published or not (046: the page of one being run). */
  findSharedByIdOrSlug(idOrSlug: string): Promise<Program | null>;
  insertCopy(copy: ProgramCopy): Promise<Id>;

  // Editing author and base programmes (admin)
  /** Author and base programmes with sessions, by tier then slug. */
  listShared(): Promise<Program[]>;
  findShared(id: Id): Promise<Program | null>;
  /** Taken by any programme other than `exceptId`. */
  slugTaken(slug: string, exceptId?: Id): Promise<boolean>;
  usage(id: Id): Promise<ProgramUsage>;
  /** Active users per programme id. */
  activeUsers(ids: readonly Id[]): Promise<Map<Id, number>>;
  create(draft: ProgramDraft): Promise<Id>;
  /**
   * Replaces the template in one transaction: existing sessions and slots updated by id, new ones
   * inserted, missing ones deleted.
   */
  replace(id: Id, draft: ProgramDraft, expected?: Date): Promise<void>;
  delete(id: Id): Promise<void>;
  /** In the catalogue for everyone, or out of it (task 033). */
  setPublished(id: Id, published: boolean): Promise<void>;
}

/**
 * Whether an athlete runs or ran a programme (task 046): the page of one taken out of the
 * catalogue stays open to them. The runs live in training, which implements this port.
 */
export interface ProgramRuns {
  ranBy(userId: Id, programId: Id): Promise<boolean>;
}

export const EXERCISE_REPOSITORY = Symbol('ExerciseRepository');
export const PROGRAM_REPOSITORY = Symbol('ProgramRepository');
export const PROGRAM_RUNS = Symbol('ProgramRuns');

/** «Мои тренировки» and «моя программа» of an athlete (task 037). */
export interface MyLibraryRepository {
  /** The athlete's container programme of «мои тренировки»; made on first use. */
  container(userId: Id): Promise<Id>;
  /** In the order they were made. */
  list(userId: Id): Promise<MyWorkout[]>;
  get(userId: Id, sessionId: Id): Promise<MyWorkout | null>;
  create(userId: Id, draft: MyWorkoutDraft): Promise<Id>;
  /** Slots with an id are updated in place, new ones inserted, the rest removed. */
  replace(sessionId: Id, draft: MyWorkoutDraft): Promise<void>;
  remove(sessionId: Id): Promise<void>;
  createProgram(userId: Id, draft: MyProgramDraft): Promise<Id>;
  /** «Моя программа» of this athlete (kind custom). */
  ownProgram(userId: Id, programId: Id): Promise<boolean>;
  replaceProgram(programId: Id, draft: MyProgramDraft): Promise<void>;
}

export const MY_LIBRARY_REPOSITORY = Symbol('MyLibraryRepository');
