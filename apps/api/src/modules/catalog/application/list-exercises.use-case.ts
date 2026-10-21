import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import type { ExerciseFilter } from '../domain/exercise.js';
import { EXERCISE_REPOSITORY, type ExerciseRepository } from '../domain/ports.js';
import { toExerciseView, type ExerciseView } from './views.js';

@Injectable()
export class ListExercises {
  constructor(@Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository) {}

  async execute(userId: Id, filter: ExerciseFilter, locale: Locale): Promise<ExerciseView[]> {
    const rows = await this.exercises.listVisible(userId, filter);
    return rows.map((e) => toExerciseView(e, locale));
  }
}
