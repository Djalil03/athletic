import { changeOver, type Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import { isoToday, type Id } from '../../../shared/kernel/index.js';
import { CATALOG_READER, type CatalogReader } from '../domain/catalog-reader.port.js';
import {
  PROGRESS_READER,
  TRAINING_UNIT_OF_WORK,
  type ProgressReader,
  type TrainingUnitOfWork,
} from '../domain/repositories.js';
import type { ProgressExerciseView } from './views.js';

/** Days back that count for «the most frequent» (task 066). */
const FREQUENT_DAYS = 90;

const daysBefore = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

/**
 * Lifts with a 1RM history: the current value, the change over 30 days and, for weighted
 * pull-ups / dips, the added-weight part. The default one comes first: a main lift of the running
 * programme done most often lately; without a programme, the one done most often in 90 days.
 */
@Injectable()
export class ListProgressExercises {
  constructor(
    @Inject(PROGRESS_READER) private readonly progress: ProgressReader,
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
  ) {}

  async execute(userId: Id, locale: Locale): Promise<ProgressExerciseView[]> {
    const withHistory = await this.progress.historyExercises(
      userId,
      daysBefore(isoToday(), FREQUENT_DAYS),
    );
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
      withHistory.map(async ({ exerciseId, points, recent }) => {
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
          recent,
        };
      }),
    );
    // The main lifts of the running programme first, then the one done in most workouts of the
    // last 90 days (no programme: that is the only rule), then the longest history.
    return views
      .sort(
        (a, b) =>
          Number(b.main) - Number(a.main) ||
          b.recent - a.recent ||
          b.points - a.points ||
          a.name.localeCompare(b.name),
      )
      .map(({ recent: _recent, ...view }) => view);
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
