import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import { isoToday, type Id } from '../../../shared/kernel/index.js';
import { UserProgramNotFoundError } from '../domain/errors.js';
import { TRAINING_UNIT_OF_WORK, type TrainingUnitOfWork } from '../domain/repositories.js';
import { WorkoutLog, type WorkoutInput } from '../domain/workout-log.js';
import { SessionPlanner } from './session-planner.js';
import type { WorkoutResultView } from './views.js';

export interface LogWorkoutInput extends Omit<WorkoutInput, 'performedOn'> {
  userProgramId: Id;
  performedOn?: string;
  bodyweightKg?: number;
}

/**
 * Records the workout against a plan recomputed here (the client never decides the weights),
 * updates 1RMs and moves the programme on. All or nothing.
 */
@Injectable()
export class LogWorkout {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    private readonly planner: SessionPlanner,
  ) {}

  async execute(userId: Id, input: LogWorkoutInput, locale: Locale): Promise<WorkoutResultView> {
    const userProgram = await this.uow.userPrograms.findOwned(userId, input.userProgramId);
    if (!userProgram?.isActive) throw new UserProgramNotFoundError();

    return this.uow.transaction(async (repos) => {
      if (input.bodyweightKg) {
        await repos.bodyMetrics.add(userId, input.bodyweightKg, input.performedOn ?? isoToday());
      }
      const { plan, template } = await this.planner.plan(userProgram, locale, repos);
      const log = WorkoutLog.record(userProgram, plan, {
        sessionId: input.sessionId,
        readiness: input.readiness,
        performedOn: input.performedOn ?? isoToday(),
        notes: input.notes,
        exercises: input.exercises,
      });

      const workoutId = await repos.workouts.add(userId, log);
      for (const [exerciseId, value] of log.oneRepMaxUpdates) {
        await repos.oneRepMaxes.upsert(userId, exerciseId, value, { source: 'workout', workoutId });
      }
      userProgram.advance(template);
      await repos.userPrograms.save(userProgram);
      return { workoutId, results: log.results, userProgram, template };
    });
  }
}
