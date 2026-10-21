import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { CATALOG_READER, type CatalogReader } from '../domain/catalog-reader.port.js';
import { UnknownExerciseError } from '../domain/errors.js';
import { OneRepMax } from '../domain/one-rep-max.js';
import {
  TRAINING_UNIT_OF_WORK,
  type OneRepMaxOrigin,
  type TrainingRepositories,
  type TrainingUnitOfWork,
} from '../domain/repositories.js';

export interface OneRepMaxInput {
  exerciseId: Id;
  /** A recent hard set: weight on the bar / belt × reps to failure. */
  set: { load: number; reps: number };
}

/** Estimate 1RM from a recent hard set (weight × reps), no max attempt needed. */
@Injectable()
export class SetOneRepMaxes {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
  ) {}

  /** `repos` and `origin` let StartProgram run this inside its transaction as the initial values. */
  async execute(
    userId: Id,
    inputs: readonly OneRepMaxInput[],
    repos: TrainingRepositories = this.uow,
    origin: OneRepMaxOrigin = { source: 'manual' },
  ): Promise<void> {
    if (inputs.length === 0) return;
    const profiles = await this.catalog.exercisesByIds(
      inputs.map((i) => i.exerciseId),
      'ru',
    );
    const bodyweight = await repos.bodyMetrics.latest(userId);

    for (const input of inputs) {
      const exercise = profiles.get(input.exerciseId);
      if (!exercise) throw new UnknownExerciseError(input.exerciseId);
      const value = OneRepMax.fromRecentSet(exercise, input.set, bodyweight);
      await repos.oneRepMaxes.upsert(userId, input.exerciseId, value, origin);
    }
  }
}
