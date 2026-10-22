import { exerciseHistory, type ExerciseHistory } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { PROGRESS_READER, type ProgressReader } from '../domain/repositories.js';

/** "Моя история" of the exercise card (task 025): last time, best e1RM, the mini chart. */
@Injectable()
export class GetExerciseHistory {
  constructor(@Inject(PROGRESS_READER) private readonly progress: ProgressReader) {}

  async execute(userId: Id, exerciseId: Id): Promise<ExerciseHistory> {
    return exerciseHistory(await this.progress.exerciseWorkouts(userId, exerciseId));
  }
}
