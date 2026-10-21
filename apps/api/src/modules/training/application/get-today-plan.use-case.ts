import { programCycle, type Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { SessionNotInWeekError } from '../domain/errors.js';
import { TRAINING_UNIT_OF_WORK, type TrainingUnitOfWork } from '../domain/repositories.js';
import { Clock } from './clock.js';
import { SessionPlanner } from './session-planner.js';
import type { TodayView } from './views.js';

/**
 * The current week of the running programme and the plan of one of its sessions: the first one
 * to do, or any other still open (`sessionId`). Null when nothing runs.
 */
@Injectable()
export class GetTodayPlan {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    private readonly planner: SessionPlanner,
    private readonly clock: Clock,
  ) {}

  async execute(userId: Id, locale: Locale, sessionId?: Id): Promise<TodayView | null> {
    const userProgram = await this.uow.userPrograms.findActive(userId);
    if (!userProgram) {
      if (sessionId) throw new SessionNotInWeekError();
      return null;
    }
    const template = await this.planner.template(userProgram, locale);
    const week = await this.planner.week(userProgram, template, this.uow, this.clock.utcToday());
    const open = (id: Id) => week.items.some((i) => i.sessionId === id && i.status === 'todo');
    if (sessionId !== undefined && !open(sessionId)) throw new SessionNotInWeekError();
    // A week always has a session to do: it closes the moment there is none.
    const shown = sessionId ?? week.next ?? template.sessions[0].id;
    const plan = await this.planner.plan(userProgram, template, shown, locale, this.uow);
    // A block ended and its review is waiting: the app shows it instead of the session (011).
    const hasPendingReview = (await this.uow.reviews.pending(userProgram.id)).length > 0;
    return {
      userProgram,
      template,
      plan,
      week,
      cycle: programCycle(template, userProgram.variant),
      hasPendingReview,
    };
  }
}
