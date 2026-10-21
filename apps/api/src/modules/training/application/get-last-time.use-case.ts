import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import {
  TRAINING_UNIT_OF_WORK,
  type LastTime,
  type TrainingUnitOfWork,
} from '../domain/repositories.js';

/** "В прошлый раз" for an exercise added during a workout (the plan has it for its slots). */
@Injectable()
export class GetLastTime {
  constructor(@Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork) {}

  async execute(userId: Id, exerciseId: Id): Promise<LastTime | null> {
    return (await this.uow.workouts.lastSets(userId, [exerciseId])).get(exerciseId) ?? null;
  }
}
