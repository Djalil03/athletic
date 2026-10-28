import { restToStore, type Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { CATALOG_READER, type CatalogReader } from '../domain/catalog-reader.port.js';
import { MY_LIBRARY, type MyLibrary } from '../domain/my-library.port.js';
import {
  ClientIdReusedError,
  SessionNotAvailableError,
  UserProgramNotFoundError,
} from '../domain/errors.js';
import { assertLocalDate } from '../domain/local-date.js';
import {
  TRAINING_UNIT_OF_WORK,
  type TrainingRepositories,
  type TrainingUnitOfWork,
} from '../domain/repositories.js';
import {
  WorkoutLog,
  workoutDuration,
  type FreeWorkoutInput,
  type LogExtras,
  type WorkoutInput,
} from '../domain/workout-log.js';
import { Clock } from './clock.js';
import { CycleReviewer } from './cycle-reviewer.js';
import { SessionPlanner } from './session-planner.js';
import type { SlotLoadChange } from '../domain/slot-load.js';
import type { WorkoutResultView } from './views.js';
import { WeekCloser } from './week-closer.js';

/**
 * The weights a workout left in its double / linear slots (task 032). A slot done twice keeps the
 * state from before the first time, so deleting the workout brings back the weight it found.
 */
export async function saveSlotLoads(
  repos: TrainingRepositories,
  userProgramId: Id,
  workoutId: Id,
  changes: readonly SlotLoadChange[],
): Promise<void> {
  const bySlot = new Map<Id, SlotLoadChange>();
  for (const c of changes) {
    const first = bySlot.get(c.slotId);
    bySlot.set(c.slotId, first ? { ...c, before: first.before } : c);
  }
  for (const c of bySlot.values()) {
    await repos.slotLoads.save(userProgramId, {
      ...c.after,
      slotId: c.slotId,
      workoutId,
      previous: c.before,
      rule: c.rule,
    });
  }
}

/** The tonnage, the duration and the records of a log, as the answer gives them (task 048). */
const v2 = (log: WorkoutLog) => ({
  durationMinutes: log.durationMinutes,
  tonnage: log.tonnage,
  records: log.records,
});

export type LogWorkoutInput =
  | (WorkoutInput & {
      kind?: 'program';
      userProgramId: Id;
      bodyweightKg?: number;
      /** When the notebook was opened (ISO time): the duration (task 048). */
      startedAt?: string;
    })
  | (FreeWorkoutInput & { kind: 'free'; bodyweightKg?: number; startedAt?: string });

export interface LogWorkoutOutcome {
  view: WorkoutResultView;
  /** True when the same clientId had already been recorded: nothing was written this time. */
  replayed: boolean;
}

/**
 * Records the workout against a plan recomputed here (the client never decides the weights),
 * updates 1RMs and closes the week when nothing is left of it. Any session still open this week
 * can be logged, in any order (task 015), as it was really done: other exercises, added ones,
 * any sets, another order, rest (task 016). Or a free workout outside the programme.
 * All or nothing, and exactly once per clientId: the programme row (or, for a free workout, the
 * user) is locked for the whole transaction, so a repeat (bad gym Wi-Fi, a double tap) waits for
 * the first one and then gets the same answer back instead of a second workout.
 */
@Injectable()
export class LogWorkout {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
    private readonly planner: SessionPlanner,
    private readonly clock: Clock,
    private readonly reviewer: CycleReviewer,
    private readonly closer: WeekCloser,
    @Inject(MY_LIBRARY) private readonly library: MyLibrary,
  ) {}

  async execute(userId: Id, input: LogWorkoutInput, locale: Locale): Promise<LogWorkoutOutcome> {
    const today = this.clock.utcToday();
    assertLocalDate(input.performedOn, today);
    return input.kind === 'free'
      ? this.free(userId, input, locale)
      : this.program(userId, input, locale, today);
  }

  /** Every exercise the workout names, from the catalogue (an unknown id is refused later). */
  private exercisesOf(input: { exercises: { exerciseId: Id }[] }, locale: Locale) {
    return this.catalog.exercisesByIds(
      [...new Set(input.exercises.map((e) => e.exerciseId))],
      locale,
    );
  }

  private async program(
    userId: Id,
    input: Extract<LogWorkoutInput, { userProgramId: Id }>,
    locale: Locale,
    today: string,
  ): Promise<LogWorkoutOutcome> {
    return this.uow.transaction(async (repos) => {
      const userProgram = await repos.userPrograms.lockOwned(userId, input.userProgramId);
      if (!userProgram) throw new UserProgramNotFoundError();

      // Checked before isActive: the replay of the session that finished the programme is fine.
      const earlier = await repos.workouts.findByClientId(userId, input.clientId);
      if (earlier) {
        if (earlier.sessionId !== input.sessionId) throw new ClientIdReusedError();
        // Templates in use are never deleted (user_programs references them).
        const template = await this.catalog.programTemplate(userProgram.programId, locale);
        const view = {
          workoutId: earlier.workoutId,
          results: earlier.results,
          userProgram,
          template,
          durationMinutes: earlier.durationMinutes,
          tonnage: earlier.tonnage,
          records: earlier.records,
        };
        return { view, replayed: true };
      }
      if (!userProgram.isActive) throw new UserProgramNotFoundError();

      // The week is read under the lock: a session done in another tab is not open any more.
      const template = await this.planner.template(userProgram, locale);
      const week = await this.planner.week(userProgram, template, repos, today);
      const item = week.items.find((i) => i.sessionId === input.sessionId);
      if (item?.status !== 'todo') throw new SessionNotAvailableError();

      // The first session of a new block: a review still open is closed as keep (SPEC R9).
      await this.reviewer.closePending(repos, userProgram.id);
      await this.bodyweight(repos, userId, input);
      const plan = await this.planner.plan(userProgram, template, input.sessionId, locale, repos);
      const log = WorkoutLog.record(
        userProgram,
        plan,
        input,
        await this.exercisesOf(input, locale),
        await this.extras(repos, userId, input),
      );

      const workoutId = await repos.workouts.add(userId, log);
      for (const [exerciseId, value] of log.oneRepMaxUpdates) {
        await repos.oneRepMaxes.upsert(userId, exerciseId, value, { source: 'workout', workoutId });
      }
      await saveSlotLoads(repos, userProgram.id, workoutId, log.slotLoadChanges);

      userProgram.startWeek(input.performedOn);
      // This was the last session left: the week closes (and maybe the block, with its review).
      const left = week.items.filter((i) => i.status === 'todo' && i.sessionId !== input.sessionId);
      if (left.length === 0) await this.closer.close(repos, userProgram, template);
      else await repos.userPrograms.save(userProgram);
      return {
        view: { workoutId, results: log.results, userProgram, template, ...v2(log) },
        replayed: false,
      };
    });
  }

  /** A free workout (SPEC F1): history and "в прошлый раз" only — no week, never a 1RM. */
  private async free(
    userId: Id,
    input: Extract<LogWorkoutInput, { kind: 'free' }>,
    locale: Locale,
  ): Promise<LogWorkoutOutcome> {
    return this.uow.transaction(async (repos) => {
      await repos.workouts.lockForUser(userId);
      const earlier = await repos.workouts.findByClientId(userId, input.clientId);
      if (earlier) {
        if (earlier.kind !== 'free') throw new ClientIdReusedError();
        const view = {
          workoutId: earlier.workoutId,
          results: earlier.results,
          userProgram: null,
          template: null,
          durationMinutes: earlier.durationMinutes,
          tonnage: earlier.tonnage,
          records: earlier.records,
        };
        return { view, replayed: true };
      }
      await this.bodyweight(repos, userId, input);
      // Started from «моя тренировка» (task 037): its plan and weights, kept on the library row.
      const library = input.sourceSessionId
        ? await this.planner.myWorkout(
            userId,
            input.sourceSessionId,
            locale,
            repos,
            input.performedOn,
          )
        : null;
      const log = WorkoutLog.recordFree(
        input,
        await this.exercisesOf(input, locale),
        await repos.bodyMetrics.latest(userId),
        library?.plan ?? null,
        await this.extras(repos, userId, input),
      );
      const workoutId = await repos.workouts.add(userId, log);
      if (library)
        await saveSlotLoads(repos, library.userProgram.id, workoutId, log.slotLoadChanges);
      return {
        view: { workoutId, results: log.results, userProgram: null, template: null, ...v2(log) },
        replayed: false,
      };
    });
  }

  /**
   * What v2 records with the workout (task 048): the best 1RM estimate of each exercise before
   * it (records), and how long it took (from the opening of the notebook, else the rests).
   */
  private async extras(
    repos: TrainingRepositories,
    userId: Id,
    input: LogWorkoutInput,
  ): Promise<LogExtras> {
    const ids = input.exercises.map((e) => e.exerciseId);
    const sets = input.exercises.flatMap((e) =>
      e.sets.map((s) => ({ restSeconds: restToStore(s.restSeconds) })),
    );
    return {
      bestBefore: await repos.workouts.bestOneRepMaxes(userId, ids),
      durationMinutes: workoutDuration(input.startedAt, sets, new Date()),
    };
  }

  private async bodyweight(
    repos: TrainingRepositories,
    userId: Id,
    input: { bodyweightKg?: number; performedOn: string },
  ): Promise<void> {
    if (input.bodyweightKg)
      await repos.bodyMetrics.add(userId, input.bodyweightKg, input.performedOn);
  }
}
