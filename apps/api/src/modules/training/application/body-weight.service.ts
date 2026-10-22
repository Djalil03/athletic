import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { TRAINING_UNIT_OF_WORK, type TrainingUnitOfWork } from '../domain/repositories.js';

/** Body weight for other modules (nutrition, task 039): training owns body_metrics. */
@Injectable()
export class BodyWeightService {
  constructor(@Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork) {}

  /** The last weight measured on or before a local date; null when there is none. */
  latestOn(userId: Id, date: string): Promise<{ weightKg: number; measuredOn: string } | null> {
    return this.uow.bodyMetrics.latestOn(userId, date);
  }
}
