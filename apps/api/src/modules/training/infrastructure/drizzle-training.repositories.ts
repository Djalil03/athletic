import { Inject, Injectable } from '@nestjs/common';
import { bestOneRepMax } from '@athletic/core';
import { and, asc, desc, eq, inArray, lt, lte, max, min, ne, or, sql } from 'drizzle-orm';
import type { Db, DbOrTx } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import {
  bodyMetrics,
  oneRepMaxHistory,
  oneRepMaxes,
  programSessions,
  sessionSkips,
  setLogs,
  userPrograms,
  workoutExerciseResults,
  workoutRecords,
  workouts,
} from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import type { BlockWorkout } from '../domain/cycle-review.js';
import { ClientIdReusedError } from '../domain/errors.js';
import type {
  BodyMetricRepository,
  CycleReviewRepository,
  OneRepMaxOrigin,
  OneRepMaxPointRow,
  OneRepMaxRecord,
  OneRepMaxRepository,
  LastTime,
  LoggedWorkout,
  RecordedWorkout,
  SessionSkipRepository,
  SlotLoadRepository,
  TrainingRepositories,
  TrainingUnitOfWork,
  UserProgramRepository,
  WorkoutRepository,
} from '../domain/repositories.js';
import { UserProgram, type NewUserProgram } from '../domain/user-program.js';
import { WorkoutLog, type PersonalRecord } from '../domain/workout-log.js';
import { DrizzleCycleReviewRepository } from './drizzle-cycle-review.repository.js';
import { DrizzleSlotLoadRepository } from './drizzle-slot-load.repository.js';

const toUserProgram = (row: typeof userPrograms.$inferSelect): UserProgram =>
  UserProgram.restore({
    id: row.id,
    userId: row.userId,
    programId: row.programId,
    variant: row.variant,
    startedOn: row.startedOn,
    block: row.currentBlock,
    week: row.currentWeek,
    nextSessionPosition: row.nextSessionPosition,
    weekStartedOn: row.weekStartedOn,
    overrides: row.overrides,
    status: row.status,
  });

class DrizzleUserProgramRepository implements UserProgramRepository {
  constructor(private readonly db: DbOrTx) {}

  async findActive(userId: Id): Promise<UserProgram | null> {
    const row = await this.db.query.userPrograms.findFirst({
      where: and(eq(userPrograms.userId, userId), eq(userPrograms.status, 'active')),
      orderBy: desc(userPrograms.createdAt),
    });
    return row ? toUserProgram(row) : null;
  }

  async findOwned(userId: Id, id: Id): Promise<UserProgram | null> {
    const row = await this.db.query.userPrograms.findFirst({
      where: and(eq(userPrograms.id, id), eq(userPrograms.userId, userId)),
    });
    return row ? toUserProgram(row) : null;
  }

  async lockOwned(userId: Id, id: Id): Promise<UserProgram | null> {
    const [row] = await this.db
      .select()
      .from(userPrograms)
      .where(and(eq(userPrograms.id, id), eq(userPrograms.userId, userId)))
      .for('update');
    return row ? toUserProgram(row) : null;
  }

  async listActive(userId: Id): Promise<UserProgram[]> {
    const rows = await this.db.query.userPrograms.findMany({
      where: and(eq(userPrograms.userId, userId), eq(userPrograms.status, 'active')),
    });
    return rows.map(toUserProgram);
  }

  async libraryOf(userId: Id, programId: Id, startedOn: string): Promise<UserProgram> {
    const where = and(
      eq(userPrograms.userId, userId),
      eq(userPrograms.programId, programId),
      eq(userPrograms.status, 'library'),
    );
    const found = await this.db.query.userPrograms.findFirst({ where });
    if (found) return toUserProgram(found);
    const [row] = await this.db
      .insert(userPrograms)
      .values({ userId, programId, variant: 'main', startedOn, status: 'library' })
      .returning();
    return toUserProgram(row);
  }

  async create(program: NewUserProgram): Promise<UserProgram> {
    const [row] = await this.db.insert(userPrograms).values(program).returning();
    return toUserProgram(row);
  }

  async save(program: UserProgram): Promise<void> {
    const s = program.snapshot();
    await this.db
      .update(userPrograms)
      .set({
        nextSessionPosition: s.nextSessionPosition,
        weekStartedOn: s.weekStartedOn,
        overrides: s.overrides,
        currentWeek: s.week,
        currentBlock: s.block,
        status: s.status,
      })
      .where(eq(userPrograms.id, s.id));
  }
}

class DrizzleOneRepMaxRepository implements OneRepMaxRepository {
  constructor(private readonly db: DbOrTx) {}

  async list(userId: Id): Promise<OneRepMaxRecord[]> {
    const rows = await this.db.query.oneRepMaxes.findMany({
      where: eq(oneRepMaxes.userId, userId),
    });
    return rows.map((r) => ({ exerciseId: r.exerciseId, value: r.value, updatedAt: r.updatedAt }));
  }

  async forExercises(userId: Id, exerciseIds: readonly Id[]): Promise<Map<Id, number>> {
    if (exerciseIds.length === 0) return new Map();
    const rows = await this.db.query.oneRepMaxes.findMany({
      where: and(
        eq(oneRepMaxes.userId, userId),
        inArray(oneRepMaxes.exerciseId, [...new Set(exerciseIds)]),
      ),
    });
    return new Map(rows.map((r) => [r.exerciseId, r.value]));
  }

  async upsert(userId: Id, exerciseId: Id, value: number, origin: OneRepMaxOrigin): Promise<void> {
    await this.db
      .insert(oneRepMaxes)
      .values({ userId, exerciseId, value })
      .onConflictDoUpdate({
        target: [oneRepMaxes.userId, oneRepMaxes.exerciseId],
        set: { value, updatedAt: new Date() },
      });
    await this.db.insert(oneRepMaxHistory).values({
      userId,
      exerciseId,
      value,
      source: origin.source,
      workoutId: origin.source === 'workout' ? origin.workoutId : null,
      reviewId: origin.source === 'review' ? origin.reviewId : null,
    });
  }

  async pointsOfWorkout(userId: Id, workoutId: Id): Promise<OneRepMaxPointRow[]> {
    return this.db
      .select({
        id: oneRepMaxHistory.id,
        exerciseId: oneRepMaxHistory.exerciseId,
        value: oneRepMaxHistory.value,
      })
      .from(oneRepMaxHistory)
      .where(
        and(
          eq(oneRepMaxHistory.userId, userId),
          eq(oneRepMaxHistory.workoutId, workoutId),
          eq(oneRepMaxHistory.source, 'workout'),
        ),
      );
  }

  async lastPoints(userId: Id, exerciseId: Id): Promise<OneRepMaxPointRow[]> {
    return this.db
      .select({
        id: oneRepMaxHistory.id,
        exerciseId: oneRepMaxHistory.exerciseId,
        value: oneRepMaxHistory.value,
      })
      .from(oneRepMaxHistory)
      .where(and(eq(oneRepMaxHistory.userId, userId), eq(oneRepMaxHistory.exerciseId, exerciseId)))
      .orderBy(desc(oneRepMaxHistory.createdAt), desc(oneRepMaxHistory.id))
      .limit(2);
  }

  async updatePoint(pointId: Id, value: number): Promise<void> {
    await this.db.update(oneRepMaxHistory).set({ value }).where(eq(oneRepMaxHistory.id, pointId));
  }

  async deletePoint(pointId: Id): Promise<void> {
    await this.db.delete(oneRepMaxHistory).where(eq(oneRepMaxHistory.id, pointId));
  }

  async setCurrent(userId: Id, exerciseId: Id, value: number | null): Promise<void> {
    const row = and(eq(oneRepMaxes.userId, userId), eq(oneRepMaxes.exerciseId, exerciseId));
    if (value === null) await this.db.delete(oneRepMaxes).where(row);
    else await this.db.update(oneRepMaxes).set({ value, updatedAt: new Date() }).where(row);
  }
}

class DrizzleBodyMetricRepository implements BodyMetricRepository {
  constructor(private readonly db: DbOrTx) {}

  async add(userId: Id, weightKg: number, measuredOn: string): Promise<void> {
    await this.db.insert(bodyMetrics).values({ userId, weightKg, measuredOn });
  }

  async latest(userId: Id): Promise<number | null> {
    const row = await this.db.query.bodyMetrics.findFirst({
      where: eq(bodyMetrics.userId, userId),
      orderBy: [desc(bodyMetrics.measuredOn), desc(bodyMetrics.createdAt)],
    });
    return row?.weightKg ?? null;
  }

  async latestOn(userId: Id, date: string) {
    const row = await this.db.query.bodyMetrics.findFirst({
      where: and(eq(bodyMetrics.userId, userId), lte(bodyMetrics.measuredOn, date)),
      orderBy: [desc(bodyMetrics.measuredOn), desc(bodyMetrics.createdAt)],
    });
    return row ? { weightKg: row.weightKg, measuredOn: row.measuredOn } : null;
  }
}

class DrizzleWorkoutRepository implements WorkoutRepository {
  constructor(private readonly db: DbOrTx) {}

  async lockForUser(userId: Id): Promise<void> {
    // Released with the transaction; keyed by the user (hashtext of the id).
    await this.db.execute(sql`select pg_advisory_xact_lock(hashtext(${'workouts:' + userId}))`);
  }

  async lastSets(userId: Id, exerciseIds: readonly Id[]): Promise<Map<Id, LastTime>> {
    const ids = [...new Set(exerciseIds)];
    if (ids.length === 0) return new Map();
    // The latest workout with each exercise, then its sets of that exercise in order.
    const latest = await this.db
      .selectDistinctOn([setLogs.exerciseId], {
        exerciseId: setLogs.exerciseId,
        workoutId: workouts.id,
        performedOn: workouts.performedOn,
      })
      .from(setLogs)
      .innerJoin(workouts, eq(workouts.id, setLogs.workoutId))
      .where(
        and(
          eq(workouts.userId, userId),
          inArray(setLogs.exerciseId, ids),
          eq(setLogs.kind, 'working'),
        ),
      )
      .orderBy(setLogs.exerciseId, desc(workouts.performedOn), desc(workouts.createdAt));
    if (latest.length === 0) return new Map();
    const sets = await this.db
      .select()
      .from(setLogs)
      .where(
        inArray(
          setLogs.workoutId,
          latest.map((l) => l.workoutId),
        ),
      )
      .orderBy(asc(setLogs.position), asc(setLogs.setIndex));
    return new Map(
      latest.map((l) => {
        const own = sets.filter(
          (s) =>
            s.workoutId === l.workoutId && s.exerciseId === l.exerciseId && s.kind === 'working',
        );
        // Logged twice in that workout: the first entry, as history shows it.
        const first = own[0]?.position;
        return [
          l.exerciseId,
          {
            performedOn: l.performedOn,
            sets: own
              .filter((s) => s.position === first)
              .map((s) => ({ load: s.load, reps: s.reps, restSeconds: s.restSeconds })),
          },
        ];
      }),
    );
  }

  async add(userId: Id, log: WorkoutLog): Promise<Id> {
    const [workout] = await this.db
      .insert(workouts)
      .values({
        userId,
        kind: log.kind,
        clientId: log.clientId,
        userProgramId: log.userProgramId,
        sessionId: log.sessionId,
        performedOn: log.performedOn,
        readiness: log.readiness,
        block: log.block,
        week: log.week,
        bodyweightKg: log.bodyweightKg,
        notes: log.notes,
        plannedSlots: log.plannedSlots ? [...log.plannedSlots] : null,
        durationMinutes: log.durationMinutes,
      })
      .returning({ id: workouts.id })
      .catch((e: unknown) => {
        // The unique (user_id, client_id) index: the key was already used (for another programme;
        // the same programme is caught earlier under its row lock).
        const err = e as { code?: string; cause?: { code?: string } };
        if ((err.cause?.code ?? err.code) === '23505') {
          throw new ClientIdReusedError();
        }
        throw e;
      });
    if (log.sets.length) {
      await this.db.insert(setLogs).values(log.sets.map((s) => ({ ...s, workoutId: workout.id })));
    }
    if (log.results.length) {
      await this.db
        .insert(workoutExerciseResults)
        .values(log.results.map(({ isPr, ...r }) => ({ ...r, workoutId: workout.id })));
    }
    if (log.records.length) {
      await this.db
        .insert(workoutRecords)
        .values(log.records.map((r) => ({ ...r, workoutId: workout.id })));
    }
    return workout.id;
  }

  /** What a workout set (task 058); `isPr` on its results is read from here. */
  private recordsOf(workoutId: Id): Promise<PersonalRecord[]> {
    return this.db
      .select({ exerciseId: workoutRecords.exerciseId, oneRepMax: workoutRecords.oneRepMax })
      .from(workoutRecords)
      .where(eq(workoutRecords.workoutId, workoutId));
  }

  async workingSetsFrom(
    userId: Id,
    exerciseIds: readonly Id[],
    from: { performedOn: string; createdAt: Date },
  ) {
    const ids = [...new Set(exerciseIds)];
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({
        workoutId: setLogs.workoutId,
        exerciseId: setLogs.exerciseId,
        totalLoad: setLogs.totalLoad,
        reps: setLogs.reps,
      })
      .from(setLogs)
      .innerJoin(workouts, eq(workouts.id, setLogs.workoutId))
      .where(
        and(
          eq(workouts.userId, userId),
          inArray(setLogs.exerciseId, ids),
          eq(setLogs.kind, 'working'),
          or(
            sql`${workouts.performedOn} > ${from.performedOn}`,
            and(
              eq(workouts.performedOn, from.performedOn),
              sql`${workouts.createdAt} >= ${from.createdAt.toISOString()}`,
            ),
          ),
        ),
      )
      .orderBy(asc(workouts.performedOn), asc(workouts.createdAt), asc(setLogs.workoutId));
    const out: { workoutId: Id; sets: { exerciseId: Id; totalLoad: number; reps: number }[] }[] =
      [];
    for (const { workoutId, ...set } of rows) {
      const last = out.at(-1);
      if (last?.workoutId === workoutId) last.sets.push(set);
      else out.push({ workoutId, sets: [set] });
    }
    return out;
  }

  async setRecords(workoutId: Id, exerciseIds: readonly Id[], records: readonly PersonalRecord[]) {
    if (exerciseIds.length === 0) return;
    await this.db
      .delete(workoutRecords)
      .where(
        and(
          eq(workoutRecords.workoutId, workoutId),
          inArray(workoutRecords.exerciseId, [...exerciseIds]),
        ),
      );
    if (records.length) {
      await this.db.insert(workoutRecords).values(records.map((r) => ({ ...r, workoutId })));
    }
  }

  async forBlock(userProgramId: Id, block: number): Promise<BlockWorkout[]> {
    const rows = await this.db.query.workouts.findMany({
      where: and(eq(workouts.userProgramId, userProgramId), eq(workouts.block, block)),
      orderBy: asc(workouts.createdAt),
    });
    if (rows.length === 0) return [];
    const sets = await this.db
      .select()
      .from(setLogs)
      .where(
        and(
          inArray(
            setLogs.workoutId,
            rows.map((w) => w.id),
          ),
          // The warm-up says nothing about the wave (task 048, W6).
          eq(setLogs.kind, 'working'),
        ),
      )
      .orderBy(asc(setLogs.setIndex));
    return rows.map((w) => ({
      sessionId: w.sessionId,
      week: w.week,
      readiness: w.readiness,
      plannedSlots: w.plannedSlots,
      sets: sets
        .filter((s) => s.workoutId === w.id)
        .map((s) => ({
          exerciseId: s.exerciseId,
          sessionExerciseId: s.sessionExerciseId,
          load: s.load,
          reps: s.reps,
          plannedLoad: s.plannedLoad,
        })),
    }));
  }

  async findLogged(userId: Id, workoutId: Id): Promise<LoggedWorkout | null> {
    const w = await this.db.query.workouts.findFirst({
      where: and(eq(workouts.id, workoutId), eq(workouts.userId, userId)),
    });
    if (!w) return null;
    const sets = await this.db
      .select()
      .from(setLogs)
      .where(eq(setLogs.workoutId, w.id))
      .orderBy(asc(setLogs.position), asc(setLogs.setIndex));
    const exercises: LoggedWorkout['exercises'] = [];
    for (const s of sets) {
      let entry = exercises.find((e) => e.position === s.position);
      if (!entry) {
        entry = {
          position: s.position,
          slotId: s.sessionExerciseId ?? s.addedSlotId,
          exerciseId: s.exerciseId,
          sets: [],
        };
        exercises.push(entry);
      }
      entry.sets.push({
        id: s.id,
        setIndex: s.setIndex,
        load: s.load,
        totalLoad: s.totalLoad,
        reps: s.reps,
        restSeconds: s.restSeconds,
        plannedLoad: s.plannedLoad,
        plannedRepsMin: s.plannedRepsMin,
        kind: s.kind,
      });
    }
    const results = await this.db
      .select()
      .from(workoutExerciseResults)
      .where(eq(workoutExerciseResults.workoutId, w.id))
      .orderBy(asc(workoutExerciseResults.position));
    return {
      id: w.id,
      kind: w.kind,
      userProgramId: w.userProgramId,
      sessionId: w.sessionId,
      block: w.block,
      week: w.week,
      performedOn: w.performedOn,
      readiness: w.readiness,
      notes: w.notes,
      bodyweightKg: w.bodyweightKg,
      createdAt: w.createdAt,
      results: WorkoutLog.markRecords(
        results.map((r) => ({
          exerciseId: r.exerciseId,
          position: r.position,
          outcome: r.outcome,
          missedReps: r.missedReps,
          oneRepMaxBefore: r.oneRepMaxBefore,
          oneRepMaxAfter: r.oneRepMaxAfter,
          nextLoad: r.nextLoad,
          suggestion: r.suggestion,
          isPr: false,
        })),
        await this.recordsOf(w.id),
      ),
      plannedSlots: w.plannedSlots,
      exercises,
    };
  }

  async datesOfBlock(userProgramId: Id, block: number) {
    const [row] = await this.db
      .select({ first: min(workouts.performedOn), last: max(workouts.performedOn) })
      .from(workouts)
      .where(and(eq(workouts.userProgramId, userProgramId), eq(workouts.block, block)));
    return row?.first && row.last ? { first: row.first, last: row.last } : null;
  }

  async firstOfWeek(userProgramId: Id, block: number, week: number): Promise<string | null> {
    const [row] = await this.db
      .select({ first: min(workouts.performedOn) })
      .from(workouts)
      .where(
        and(
          eq(workouts.userProgramId, userProgramId),
          eq(workouts.block, block),
          eq(workouts.week, week),
        ),
      );
    return row?.first ?? null;
  }

  async updateSets(sets: readonly { id: Id; load: number; totalLoad: number; reps: number }[]) {
    for (const s of sets) {
      await this.db
        .update(setLogs)
        .set({ load: s.load, totalLoad: s.totalLoad, reps: s.reps })
        .where(eq(setLogs.id, s.id));
    }
  }

  async updateNotes(workoutId: Id, notes: string | null): Promise<void> {
    await this.db.update(workouts).set({ notes }).where(eq(workouts.id, workoutId));
  }

  async updateResult(
    workoutId: Id,
    position: number,
    result: {
      outcome: 'complete' | 'nearMiss' | 'miss' | 'firstSession';
      missedReps: number;
      oneRepMaxBefore: number | null;
      oneRepMaxAfter: number | null;
      nextLoad: number | null;
      suggestion: 'increase' | 'hold' | 'rollback' | 'start' | null;
    },
  ): Promise<void> {
    await this.db
      .update(workoutExerciseResults)
      .set(result)
      .where(
        and(
          eq(workoutExerciseResults.workoutId, workoutId),
          eq(workoutExerciseResults.position, position),
        ),
      );
  }

  async delete(workoutId: Id): Promise<void> {
    await this.db.delete(workouts).where(eq(workouts.id, workoutId));
  }

  async sessionsDone(userProgramId: Id, block: number, week: number): Promise<Id[]> {
    const rows = await this.db
      .select({ sessionId: workouts.sessionId })
      .from(workouts)
      .where(
        and(
          eq(workouts.userProgramId, userProgramId),
          eq(workouts.block, block),
          eq(workouts.week, week),
        ),
      );
    return [...new Set(rows.map((r) => r.sessionId).filter((id): id is Id => id !== null))];
  }

  async findByClientId(userId: Id, clientId: Id): Promise<RecordedWorkout | null> {
    const workout = await this.db.query.workouts.findFirst({
      where: and(eq(workouts.userId, userId), eq(workouts.clientId, clientId)),
    });
    if (!workout) return null;
    const results = await this.db
      .select()
      .from(workoutExerciseResults)
      .where(eq(workoutExerciseResults.workoutId, workout.id))
      .orderBy(asc(workoutExerciseResults.position));
    // The tonnage again, from the stored working sets (task 048); the records as stored (058).
    const sets = await this.db
      .select()
      .from(setLogs)
      .where(and(eq(setLogs.workoutId, workout.id), eq(setLogs.kind, 'working')));
    const tonnage = Math.round(sets.reduce((sum, s) => sum + s.totalLoad * s.reps, 0) * 10) / 10;
    const records = await this.recordsOf(workout.id);
    return {
      workoutId: workout.id,
      kind: workout.kind,
      sessionId: workout.sessionId,
      durationMinutes: workout.durationMinutes,
      tonnage,
      records,
      results: WorkoutLog.markRecords(
        results.map((r) => ({
          exerciseId: r.exerciseId,
          position: r.position,
          outcome: r.outcome,
          missedReps: r.missedReps,
          oneRepMaxBefore: r.oneRepMaxBefore,
          oneRepMaxAfter: r.oneRepMaxAfter,
          nextLoad: r.nextLoad,
          suggestion: r.suggestion,
          isPr: false,
        })),
        records,
      ),
    };
  }

  async bestOneRepMaxes(
    userId: Id,
    exerciseIds: readonly Id[],
    before?: { workoutId: Id; performedOn: string; createdAt: Date },
  ): Promise<Map<Id, number>> {
    const ids = [...new Set(exerciseIds)];
    if (ids.length === 0) return new Map();
    const rows = await this.db
      .select({ exerciseId: setLogs.exerciseId, load: setLogs.totalLoad, reps: setLogs.reps })
      .from(setLogs)
      .innerJoin(workouts, eq(workouts.id, setLogs.workoutId))
      .where(
        and(
          eq(workouts.userId, userId),
          inArray(setLogs.exerciseId, ids),
          eq(setLogs.kind, 'working'),
          before
            ? and(
                ne(workouts.id, before.workoutId),
                or(
                  lt(workouts.performedOn, before.performedOn),
                  and(
                    eq(workouts.performedOn, before.performedOn),
                    lt(workouts.createdAt, before.createdAt),
                  ),
                ),
              )
            : undefined,
        ),
      );
    const best = new Map<Id, number>();
    for (const r of rows) {
      const e1rm = bestOneRepMax([{ load: r.load, reps: r.reps }]);
      if (e1rm > (best.get(r.exerciseId) ?? 0)) best.set(r.exerciseId, e1rm);
    }
    return best;
  }
}

class DrizzleSessionSkipRepository implements SessionSkipRepository {
  constructor(private readonly db: DbOrTx) {}

  async forWeek(userProgramId: Id, block: number, week: number): Promise<Id[]> {
    // In the order of the programme, not of the table: a repeated request answers the same list.
    const rows = await this.db
      .select({ sessionId: sessionSkips.sessionId })
      .from(sessionSkips)
      .innerJoin(programSessions, eq(programSessions.id, sessionSkips.sessionId))
      .where(
        and(
          eq(sessionSkips.userProgramId, userProgramId),
          eq(sessionSkips.block, block),
          eq(sessionSkips.week, week),
        ),
      )
      .orderBy(asc(programSessions.position));
    return rows.map((r) => r.sessionId);
  }

  async add(userProgramId: Id, block: number, week: number, sessionIds: readonly Id[]) {
    if (sessionIds.length === 0) return;
    await this.db
      .insert(sessionSkips)
      .values(sessionIds.map((sessionId) => ({ userProgramId, block, week, sessionId })))
      .onConflictDoNothing();
  }
}

class DrizzleTrainingRepositories implements TrainingRepositories {
  readonly userPrograms: UserProgramRepository;
  readonly oneRepMaxes: OneRepMaxRepository;
  readonly bodyMetrics: BodyMetricRepository;
  readonly workouts: WorkoutRepository;
  readonly reviews: CycleReviewRepository;
  readonly skips: SessionSkipRepository;
  readonly slotLoads: SlotLoadRepository;

  constructor(db: DbOrTx) {
    this.userPrograms = new DrizzleUserProgramRepository(db);
    this.oneRepMaxes = new DrizzleOneRepMaxRepository(db);
    this.bodyMetrics = new DrizzleBodyMetricRepository(db);
    this.workouts = new DrizzleWorkoutRepository(db);
    this.reviews = new DrizzleCycleReviewRepository(db);
    this.skips = new DrizzleSessionSkipRepository(db);
    this.slotLoads = new DrizzleSlotLoadRepository(db);
  }
}

@Injectable()
export class DrizzleTrainingUnitOfWork
  extends DrizzleTrainingRepositories
  implements TrainingUnitOfWork
{
  constructor(@Inject(DB) private readonly db: Db) {
    super(db);
  }

  transaction<T>(work: (repos: TrainingRepositories) => Promise<T>): Promise<T> {
    return this.db.transaction((tx) => work(new DrizzleTrainingRepositories(tx)));
  }
}
