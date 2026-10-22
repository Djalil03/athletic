import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../../shared/kernel/index.js';
import {
  ExerciseInUseError,
  ExerciseNotFoundError,
  InvalidExerciseError,
} from '../../domain/errors.js';
import { draftOf, validateExerciseDraft, type ExerciseInput } from '../../domain/exercise.js';
import { EXERCISE_REPOSITORY, type ExerciseRepository } from '../../domain/ports.js';
import { toAdminExercise, type AdminExerciseView } from './admin-views.js';

/** Shared exercises with all their languages. */
@Injectable()
export class ListAdminExercises {
  constructor(@Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository) {}

  async execute(): Promise<AdminExerciseView[]> {
    return (await this.exercises.listShared()).map(toAdminExercise);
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

  async execute(id: Id, input: Omit<ExerciseInput, 'slug'>): Promise<AdminExerciseView> {
    const current = await this.exercises.findShared(id);
    if (!current) throw new ExerciseNotFoundError();
    const { slug: _slug, ...draft } = draftOf(
      { ...input, slug: current.slug },
      current.slug,
      current,
    );
    const errors = validateExerciseDraft({ ...draft, slug: current.slug });
    if (errors.length) throw new InvalidExerciseError(errors);
    await this.exercises.replace(id, draft);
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
