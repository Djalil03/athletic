import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { CATALOG_READER, type CatalogReader } from '../domain/catalog-reader.port.js';
import {
  TRAINING_UNIT_OF_WORK,
  type TrainingUnitOfWork,
  type WorkoutHistoryEntry,
} from '../domain/repositories.js';
import { isEditable } from '../domain/workout-edit.js';
import { Clock } from './clock.js';
import { ProgramContexts } from './program-contexts.js';
import type { WorkoutHistoryItemView } from './views.js';
import { editContext } from './workout-edit.use-cases.js';

/**
 * Lines of the workout feed as the screen shows them: session names, phases, exercise names,
 * whether a line can still be corrected (task 018). The feed and a single workout (022) share it.
 */
@Injectable()
export class WorkoutHistoryPresenter {
  constructor(
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
    private readonly programs: ProgramContexts,
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    private readonly clock: Clock,
  ) {}

  async present(
    userId: Id,
    entries: readonly WorkoutHistoryEntry[],
    locale: Locale,
  ): Promise<WorkoutHistoryItemView[]> {
    const editing = await editContext(this.uow, userId, this.clock.utcToday());
    const [contexts, exercises] = await Promise.all([
      this.programs.load(
        userId,
        entries.map((w) => w.userProgramId),
        locale,
      ),
      this.catalog.exercisesByIds(
        entries.flatMap((w) => w.exercises.map((e) => e.exerciseId)),
        locale,
      ),
    ]);
    return entries.map((w) => {
      const context = w.userProgramId ? contexts.get(w.userProgramId) : undefined;
      return {
        id: w.id,
        kind: w.kind,
        performedOn: w.performedOn,
        notes: w.notes,
        editable: w.kind !== 'skip' && isEditable({ ...w, kind: w.kind }, editing),
        sessionName: context?.sessionName(w.sessionId) ?? null,
        readiness: w.readiness,
        block: w.block,
        week: w.week,
        phase: context?.phaseAt(w.block, w.week) ?? null,
        durationMinutes: w.durationMinutes,
        tonnage: w.tonnage,
        exercises: w.exercises.map((e) => ({
          exerciseId: e.exerciseId,
          name: exercises.get(e.exerciseId)?.name ?? '',
          bodyweightLoaded: exercises.get(e.exerciseId)?.bodyweightLoaded ?? false,
          sets: e.sets,
          outcome: e.result?.outcome ?? null,
          missedReps: e.result?.missedReps ?? null,
          oneRepMaxBefore: e.result?.oneRepMaxBefore ?? null,
          oneRepMaxAfter: e.result?.oneRepMaxAfter ?? null,
          isPr: e.result?.isPr ?? false,
        })),
      };
    });
  }
}
