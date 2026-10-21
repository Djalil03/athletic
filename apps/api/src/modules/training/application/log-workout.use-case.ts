import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { CATALOG_READER, type CatalogReader } from '../domain/catalog-reader.port.js';
import { ClientIdReusedError, UserProgramNotFoundError } from '../domain/errors.js';
import { assertLocalDate } from '../domain/local-date.js';
import { TRAINING_UNIT_OF_WORK, type TrainingUnitOfWork } from '../domain/repositories.js';
import { WorkoutLog, type WorkoutInput } from '../domain/workout-log.js';
import { Clock } from './clock.js';
import { CycleReviewer } from './cycle-reviewer.js';
import { SessionPlanner } from './session-planner.js';
import type { WorkoutResultView } from './views.js';

export interface LogWorkoutInput extends WorkoutInput {
  userProgramId: Id;
  bodyweightKg?: number;
}

export interface LogWorkoutOutcome {
  view: WorkoutResultView;
  /** True when the same clientId had already been recorded: nothing was written this time. */
  replayed: boolean;
}

/**
 * Records the workout against a plan recomputed here (the client never decides the weights),
 * updates 1RMs and moves the programme on. All or nothing, and exactly once per clientId: the
 * programme row is locked for the whole transaction, so a repeat (bad gym Wi-Fi, a double tap)
 * waits for the first one and then gets the same answer back instead of a second workout.
 */
@Injectable()
export class LogWorkout {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
    private readonly planner: SessionPlanner,
    private readonly clock: Clock,
    private readonly reviewer: CycleReviewer,
  ) {}

  async execute(userId: Id, input: LogWorkoutInput, locale: Locale): Promise<LogWorkoutOutcome> {
    assertLocalDate(input.performedOn, this.clock.utcToday());

    return this.uow.transaction(async (repos) => {
      const userProgram = await repos.userPrograms.lockOwned(userId, input.userProgramId);
      if (!userProgram) throw new UserProgramNotFoundError();

      // Checked before isActive: the replay of the session that finished the programme is fine.
      const earlier = await repos.workouts.findByClientId(userId, input.clientId);
      if (earlier) {
        if (earlier.sessionId !== input.sessionId) throw new ClientIdReusedError();
        // Templates in use are never deleted (user_programs references them).
        const template = (await this.catalog.programTemplate(userProgram.programId, locale))!;
        const view = {
          workoutId: earlier.workoutId,
          results: earlier.results,
          userProgram,
          template,
        };
        return { view, replayed: true };
      }
      if (!userProgram.isActive) throw new UserProgramNotFoundError();
      // The first session of a new block: a review still open is closed as keep (SPEC R9).
      await this.reviewer.closePending(repos, userProgram.id);

      if (input.bodyweightKg) {
        await repos.bodyMetrics.add(userId, input.bodyweightKg, input.performedOn);
      }
      // The session check (sessionId) runs on the state read under the lock.
      const { plan, template } = await this.planner.plan(userProgram, locale, repos);
      const log = WorkoutLog.record(userProgram, plan, input);

      const workoutId = await repos.workouts.add(userId, log);
      for (const [exerciseId, value] of log.oneRepMaxUpdates) {
        await repos.oneRepMaxes.upsert(userId, exerciseId, value, { source: 'workout', workoutId });
      }
      const { block } = userProgram.position;
      userProgram.advance(template);
      await repos.userPrograms.save(userProgram);
      // This session ended the block: review its main lifts (SPEC R4).
      if (userProgram.position.block > block) {
        await this.reviewer.afterBlock(repos, userProgram, template, block);
      }
      return { view: { workoutId, results: log.results, userProgram, template }, replayed: false };
    });
  }
}
