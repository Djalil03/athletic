import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { assertLocalDate } from '../domain/local-date.js';
import { TRAINING_UNIT_OF_WORK, type TrainingUnitOfWork } from '../domain/repositories.js';
import { Clock } from './clock.js';

/** Body weight on the athlete's local date (sent by the client, task 007). */
@Injectable()
export class AddBodyMetric {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    private readonly clock: Clock,
  ) {}

  execute(userId: Id, weightKg: number, measuredOn: string): Promise<void> {
    assertLocalDate(measuredOn, this.clock.utcToday());
    return this.uow.bodyMetrics.add(userId, weightKg, measuredOn);
  }
}
