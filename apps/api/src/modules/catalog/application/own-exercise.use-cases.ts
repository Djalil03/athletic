import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Id } from '../../../shared/kernel/index.js';
import {
  ExerciseInUseError,
  ExerciseNotFoundError,
  InvalidExerciseError,
} from '../domain/errors.js';
import { ownDraft, validateOwnExercise, type OwnExerciseInput } from '../domain/own-exercise.js';
import { EXERCISE_REPOSITORY, type ExerciseRepository } from '../domain/ports.js';
import { GetExercise, type ExerciseCardView } from './search-exercises.use-case.js';

/** Own slugs are not shown anywhere; a short random one keeps them unique. */
const ownSlug = () => `own-${randomUUID().slice(0, 8)}`;

/** POST /me/exercises: made from an empty search and picked at once (task 028). */
@Injectable()
export class CreateOwnExercise {
  constructor(
    @Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository,
    private readonly card: GetExercise,
  ) {}

  async execute(userId: Id, input: OwnExerciseInput, locale: Locale): Promise<ExerciseCardView> {
    const errors = validateOwnExercise(input);
    if (errors.length) throw new InvalidExerciseError(errors);
    let slug = ownSlug();
    while (await this.exercises.slugTaken(slug)) slug = ownSlug();
    const id = await this.exercises.createOwn(userId, ownDraft(input, locale, slug));
    return this.card.execute(userId, id, locale);
  }
}

/** PATCH /me/exercises/:id: the author's fields, or hidden from the search. Others' are 404. */
@Injectable()
export class UpdateOwnExercise {
  constructor(
    @Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository,
    private readonly card: GetExercise,
  ) {}

  async execute(
    userId: Id,
    id: Id,
    patch: Partial<OwnExerciseInput> & { hidden?: boolean },
    locale: Locale,
  ): Promise<ExerciseCardView> {
    const current = await this.exercises.findOwn(userId, id);
    if (!current) throw new ExerciseNotFoundError();
    const name =
      current.translations.find((t) => t.locale === locale)?.name ??
      current.translations[0]?.name ??
      '';
    const input: OwnExerciseInput = {
      name: patch.name ?? name,
      primaryMuscle: patch.primaryMuscle ?? current.primaryMuscles[0] ?? '',
      secondaryMuscles: patch.secondaryMuscles ?? current.secondaryMuscles,
      equipment: patch.equipment ?? current.equipment,
      bodyweightLoaded: patch.bodyweightLoaded ?? current.bodyweightLoaded,
    };
    const errors = validateOwnExercise(input);
    if (errors.length) throw new InvalidExerciseError(errors);
    const { slug: _slug, ...draft } = ownDraft(input, locale, current.slug, current);
    await this.exercises.replace(id, { ...draft, hidden: patch.hidden ?? current.hidden });
    return this.card.execute(userId, id, locale);
  }
}

/** DELETE /me/exercises/:id: only while nothing was logged with it; then hide it instead. */
@Injectable()
export class DeleteOwnExercise {
  constructor(@Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository) {}

  async execute(userId: Id, id: Id, locale: Locale): Promise<void> {
    if (!(await this.exercises.findOwn(userId, id))) throw new ExerciseNotFoundError();
    const usage = await this.exercises.usage(id, locale);
    if (usage.programs.length > 0 || usage.loggedSets > 0) throw new ExerciseInUseError(usage);
    await this.exercises.delete(id);
  }
}
