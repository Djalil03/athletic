import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../../shared/kernel/index.js';
import {
  ExerciseInUseError,
  ExerciseNotFoundError,
  InvalidExerciseError,
} from '../../domain/errors.js';
import {
  draftOf,
  validateExerciseDraft,
  validateTranslationPatch,
  type ExerciseInput,
  type TranslationPatch,
} from '../../domain/exercise.js';
import type { UserExercise } from '../../domain/own-exercise.js';
import { EXERCISE_REPOSITORY, type ExerciseRepository } from '../../domain/ports.js';
import { toAdminExercise, type AdminExerciseView } from './admin-views.js';

/** What the list of the admin area shows (task 029: the read-through queue). */
export interface AdminExerciseFilter {
  /** Its translation in `locale` (Russian when not given) has this status. */
  translationStatus?: 'machine' | 'reviewed';
  locale?: Locale;
  /** Only the 100 most used. */
  priority?: 'top100';
}

/** Shared exercises with all their languages; the 100 most used first. */
@Injectable()
export class ListAdminExercises {
  constructor(@Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository) {}

  async execute(filter: AdminExerciseFilter = {}): Promise<AdminExerciseView[]> {
    const locale = filter.locale ?? 'ru';
    return (await this.exercises.listShared())
      .filter((e) => !filter.priority || e.reviewPriority)
      .filter(
        (e) =>
          !filter.translationStatus ||
          e.translations.find((t) => t.locale === locale)?.status === filter.translationStatus,
      )
      .sort((a, b) => Number(b.reviewPriority) - Number(a.reviewPriority))
      .map(toAdminExercise);
  }
}

/** PATCH /admin/exercises/:id/translations/:locale: name, aliases, technique, «вычитано». */
@Injectable()
export class UpdateExerciseTranslation {
  constructor(@Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository) {}

  async execute(id: Id, locale: Locale, patch: TranslationPatch): Promise<AdminExerciseView> {
    if (!(await this.exercises.findShared(id))) throw new ExerciseNotFoundError();
    const errors = validateTranslationPatch(patch);
    if (errors.length) throw new InvalidExerciseError(errors);
    if (!(await this.exercises.updateTranslation(id, locale, patch)))
      throw new ExerciseNotFoundError();
    return toAdminExercise((await this.exercises.findShared(id))!);
  }
}

@Injectable()
export class CreateExercise {
  constructor(@Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository) {}

  async execute(input: ExerciseInput & { slug: string }): Promise<AdminExerciseView> {
    const draft = draftOf(input, input.slug, null);
    const errors = validateExerciseDraft(draft);
    if (await this.exercises.slugTaken(draft.slug)) errors.push({ path: 'slug', code: 'taken' });
    if (errors.length) throw new InvalidExerciseError(errors);
    const id = await this.exercises.create(draft);
    return toAdminExercise((await this.exercises.findShared(id))!);
  }
}

/** Replaces fields and translations; the slug never changes after creation. */
@Injectable()
export class ReplaceExercise {
  constructor(@Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository) {}

  async execute(
    id: Id,
    input: Omit<ExerciseInput, 'slug'>,
    expectedUpdatedAt?: Date,
  ): Promise<AdminExerciseView> {
    const current = await this.exercises.findShared(id);
    if (!current) throw new ExerciseNotFoundError();
    const { slug: _slug, ...draft } = draftOf(
      { ...input, slug: current.slug },
      current.slug,
      current,
    );
    const errors = validateExerciseDraft({ ...draft, slug: current.slug });
    if (errors.length) throw new InvalidExerciseError(errors);
    await this.exercises.replace(id, draft, expectedUpdatedAt);
    return toAdminExercise((await this.exercises.findShared(id))!);
  }
}

/** Refused while the exercise is in a programme or in someone's log: hide it instead (SPEC 10). */
@Injectable()
export class DeleteExercise {
  constructor(@Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository) {}

  async execute(id: Id, locale: Locale): Promise<void> {
    if (!(await this.exercises.findShared(id))) throw new ExerciseNotFoundError();
    const usage = await this.exercises.usage(id, locale);
    if (usage.programs.length > 0 || usage.loggedSets > 0) throw new ExerciseInUseError(usage);
    await this.exercises.delete(id);
  }
}

/** GET /admin/exercises?source=user: athletes' own exercises with their author (task 028). */
@Injectable()
export class ListUserExercises {
  constructor(@Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository) {}

  execute(): Promise<UserExercise[]> {
    return this.exercises.listUserMade();
  }
}

/**
 * POST /admin/exercises/:id/publish: an athlete's exercise joins the shared catalogue. The id
 * stays, so the author's history stays with it.
 */
@Injectable()
export class PublishExercise {
  constructor(@Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository) {}

  async execute(id: Id): Promise<AdminExerciseView> {
    const mine = (await this.exercises.byIds([id]))[0];
    if (!mine || mine.ownerId === null) throw new ExerciseNotFoundError();
    await this.exercises.publish(id);
    return toAdminExercise((await this.exercises.findShared(id))!);
  }
}
