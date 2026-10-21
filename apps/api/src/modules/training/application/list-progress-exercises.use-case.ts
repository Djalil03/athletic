import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import { isoToday, type Id } from '../../../shared/kernel/index.js';
import { CATALOG_READER, type CatalogReader } from '../domain/catalog-reader.port.js';
import { changeOver } from '../domain/progress.js';
import {
  PROGRESS_READER,
  TRAINING_UNIT_OF_WORK,
  type ProgressReader,
  type TrainingUnitOfWork,
} from '../domain/repositories.js';
import type { ProgressExerciseView } from './views.js';

/**
 * Lifts with a 1RM history: the current value, the change over 30 days and, for weighted
 * pull-ups / dips, the added-weight part. The default one comes first: a main lift of the running
 * programme with the longest history.
 */
@Injectable()
export class ListProgressExercises {
  constructor(
    @Inject(PROGRESS_READER) private readonly progress: ProgressReader,
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
  ) {}

  async execute(userId: Id, locale: Locale): Promise<ProgressExerciseView[]> {
    const withHistory = await this.progress.historyExercises(userId);
    if (withHistory.length === 0) return [];
    const ids = withHistory.map((e) => e.exerciseId);
    const [exercises, current, bodyweight, mainIds] = await Promise.all([
      this.catalog.exercisesByIds(ids, locale),
      this.uow.oneRepMaxes.forExercises(userId, ids),
      this.uow.bodyMetrics.latest(userId),
      this.mainLiftsOfRunningProgram(userId, locale),
    ]);
    const today = isoToday();

    const views = await Promise.all(
      withHistory.map(async ({ exerciseId, points }) => {
        const exercise = exercises.get(exerciseId);
        const value = current.get(exerciseId) ?? null;
        const history = await this.progress.oneRepMaxHistory(userId, exerciseId);
        const loaded = exercise?.bodyweightLoaded ?? false;
        return {
          exerciseId,
          name: exercise?.name ?? '',
          bodyweightLoaded: loaded,
          oneRepMax: value,
          addedOneRepMax:
            loaded && value !== null && bodyweight !== null
              ? Math.round((value - bodyweight) * 10) / 10
              : null,
          change: value === null ? null : changeOver(history, value, today),
          points,
          main: mainIds.has(exerciseId),
        };
      }),
    );
    return views.sort(
      (a, b) =>
        Number(b.main) - Number(a.main) || b.points - a.points || a.name.localeCompare(b.name),
    );
  }

  private async mainLiftsOfRunningProgram(userId: Id, locale: Locale): Promise<Set<Id>> {
    const running = await this.uow.userPrograms.findActive(userId);
    const template = running ? await this.catalog.programTemplate(running.programId, locale) : null;
    if (!running || !template) return new Set();
    return new Set(
      template.sessions.flatMap((s) =>
        s.exercises.filter((e) => e.role === 'main').map((e) => running.exerciseFor(e)),
      ),
    );
  }
}
