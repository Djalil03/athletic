import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import {
  TRAINING_UNIT_OF_WORK,
  type OneRepMaxRecord,
  type TrainingUnitOfWork,
} from '../domain/repositories.js';

@Injectable()
export class ListOneRepMaxes {
  constructor(@Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork) {}

  execute(userId: Id): Promise<OneRepMaxRecord[]> {
    return this.uow.oneRepMaxes.list(userId);
  }
}
