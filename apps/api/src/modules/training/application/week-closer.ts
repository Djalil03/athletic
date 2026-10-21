import { Injectable } from '@nestjs/common';
import type { ProgramTemplate } from '../domain/catalog-reader.port.js';
import type { TrainingRepositories } from '../domain/repositories.js';
import type { UserProgram } from '../domain/user-program.js';
import { CycleReviewer } from './cycle-reviewer.js';

/**
 * Closes the current week (every session done or skipped, SPEC notebook N2): the next week, the
 * next block — with the wave review of the block that ended (SPEC R4) — or the end. Runs inside
 * the caller's transaction (LogWorkout, AdvanceWeek).
 */
@Injectable()
export class WeekCloser {
  constructor(private readonly reviewer: CycleReviewer) {}

  async close(
    repos: TrainingRepositories,
    userProgram: UserProgram,
    template: ProgramTemplate,
  ): Promise<void> {
    const { block } = userProgram.position;
    userProgram.closeWeek(template);
    await repos.userPrograms.save(userProgram);
    if (userProgram.position.block > block) {
      await this.reviewer.afterBlock(repos, userProgram, template, block);
    }
  }
}
