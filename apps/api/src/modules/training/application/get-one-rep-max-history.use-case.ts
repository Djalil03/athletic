import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { PROGRESS_READER, type ProgressReader } from '../domain/repositories.js';
import { ProgramContexts } from './program-contexts.js';
import type { OneRepMaxPointView } from './views.js';

/** Every change of one lift's 1RM, oldest first, with the workout's readiness and cycle phase. */
@Injectable()
export class GetOneRepMaxHistory {
  constructor(
    @Inject(PROGRESS_READER) private readonly progress: ProgressReader,
    private readonly programs: ProgramContexts,
  ) {}

  async execute(userId: Id, exerciseId: Id, locale: Locale): Promise<OneRepMaxPointView[]> {
    const points = await this.progress.oneRepMaxHistory(userId, exerciseId);
    const contexts = await this.programs.load(
      userId,
      points.map((p) => p.workout?.userProgramId ?? null),
      locale,
    );
    return points.map((p) => {
      const w = p.workout;
      const context = w?.userProgramId ? contexts.get(w.userProgramId) : undefined;
      return {
        date: p.date,
        value: p.value,
        source: p.source,
        review: p.review,
        readiness: w?.readiness ?? null,
        outcome: w?.outcome ?? null,
        block: w?.block ?? null,
        week: w?.week ?? null,
        phase: context?.phaseAt(w?.block ?? null, w?.week ?? null) ?? null,
      };
    });
  }
}
