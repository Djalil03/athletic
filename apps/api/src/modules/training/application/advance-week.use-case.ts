import type { CyclePosition, Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { UserProgramNotFoundError, WeekMismatchError } from '../domain/errors.js';
import { TRAINING_UNIT_OF_WORK, type TrainingUnitOfWork } from '../domain/repositories.js';
import { Clock } from './clock.js';
import { SessionPlanner } from './session-planner.js';
import type { UserProgramView } from './views.js';
import { WeekCloser } from './week-closer.js';

export interface AdvanceWeekView extends UserProgramView {
  /** The sessions of that week marked as skipped. */
  skipped: Id[];
}

/**
 * "Следующая неделя" (SPEC notebook N2): the sessions of the week not done yet become skips and
 * the week closes — next week, next block with its wave review, or the end. The client names the
 * week it means: the same request again (a double tap, a retry) finds that week just closed and
 * answers the same without skipping another one; an older week is a conflict.
 */
@Injectable()
export class AdvanceWeek {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    private readonly planner: SessionPlanner,
    private readonly clock: Clock,
    private readonly closer: WeekCloser,
  ) {}

  async execute(userId: Id, target: CyclePosition, locale: Locale): Promise<AdvanceWeekView> {
    return this.uow.transaction(async (repos) => {
      const active = await repos.userPrograms.findActive(userId);
      const userProgram = active && (await repos.userPrograms.lockOwned(userId, active.id));
      if (!userProgram?.isActive) throw new UserProgramNotFoundError();
      const template = await this.planner.template(userProgram, locale);
      const same = (p: CyclePosition | null) =>
        p !== null && p.block === target.block && p.week === target.week;

      if (same(userProgram.position)) {
        const week = await this.planner.week(userProgram, template, repos, this.clock.utcToday());
        const skipped = week.items.filter((i) => i.status === 'todo').map((i) => i.sessionId);
        await repos.skips.add(userProgram.id, target.block, target.week, skipped);
        await this.closer.close(repos, userProgram, template);
        return { userProgram, template, skipped };
      }
      // Already moved on from exactly this week: the same answer, nothing new skipped.
      if (same(userProgram.previousWeek(template))) {
        const skipped = await repos.skips.forWeek(userProgram.id, target.block, target.week);
        return { userProgram, template, skipped };
      }
      throw new WeekMismatchError();
    });
  }
}
