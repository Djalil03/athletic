import { programCycle, type Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { TRAINING_UNIT_OF_WORK, type TrainingUnitOfWork } from '../domain/repositories.js';
import { SessionPlanner } from './session-planner.js';
import type { TodayView } from './views.js';

/** The next session of the running programme with weights; null when nothing runs. */
@Injectable()
export class GetTodayPlan {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    private readonly planner: SessionPlanner,
  ) {}

  async execute(userId: Id, locale: Locale): Promise<TodayView | null> {
    const userProgram = await this.uow.userPrograms.findActive(userId);
    if (!userProgram) return null;
    const { plan, template } = await this.planner.plan(userProgram, locale, this.uow);
    // A block ended and its review is waiting: the app shows it instead of the session (011).
    const hasPendingReview = (await this.uow.reviews.pending(userProgram.id)).length > 0;
    return {
      userProgram,
      template,
      plan,
      cycle: programCycle(template, userProgram.variant),
      hasPendingReview,
    };
  }
}
