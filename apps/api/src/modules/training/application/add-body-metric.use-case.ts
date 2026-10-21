import { Inject, Injectable } from '@nestjs/common';
import { isoToday, type Id } from '../../../shared/kernel/index.js';
import { TRAINING_UNIT_OF_WORK, type TrainingUnitOfWork } from '../domain/repositories.js';

@Injectable()
export class AddBodyMetric {
  constructor(@Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork) {}

  execute(userId: Id, weightKg: number, measuredOn: string = isoToday()): Promise<void> {
    return this.uow.bodyMetrics.add(userId, weightKg, measuredOn);
  }
}
