import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { EXERCISE_REPOSITORY, type ExerciseRepository } from '../domain/ports.js';
import { toExerciseView, type ExerciseView } from './views.js';

/** Localised exercises by id — for programme details here and for the training module. */
@Injectable()
export class ExerciseLookup {
  constructor(@Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository) {}

  async byIds(ids: readonly Id[], locale: Locale): Promise<Map<Id, ExerciseView>> {
    if (ids.length === 0) return new Map();
    const rows = await this.exercises.byIds([...new Set(ids)]);
    return new Map(rows.map((e) => [e.id, toExerciseView(e, locale)]));
  }
}
