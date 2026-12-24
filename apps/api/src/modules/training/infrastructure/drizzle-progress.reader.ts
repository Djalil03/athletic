import type { HistoryWorkout } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import {
  bodyMetrics,
  cycleReviews,
  oneRepMaxHistory,
  sessionSkips,
  setLogs,
  userPrograms,
  workoutExerciseResults,
  workoutRecords,
  workouts,
} from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import type {
  BodyMetricPoint,
  OneRepMaxPoint,
  ProgressReader,
  WorkoutCursor,
  WorkoutHistoryEntry,
} from '../domain/repositories.js';

type ResultRow = typeof workoutExerciseResults.$inferSelect;

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

@Injectable()
export class DrizzleProgressReader implements ProgressReader {
  constructor(@Inject(DB) private readonly db: Db) {}

  async oneRepMaxHistory(userId: Id, exerciseId: Id): Promise<OneRepMaxPoint[]> {
    const rows = await this.db
      .select({
        value: oneRepMaxHistory.value,
        source: oneRepMaxHistory.source,
        createdAt: oneRepMaxHistory.createdAt,
        workoutId: workouts.id,
        performedOn: workouts.performedOn,
        userProgramId: workouts.userProgramId,
        readiness: workouts.readiness,
        block: workouts.block,
        week: workouts.week,
        chosen: cycleReviews.chosen,
        recommended: cycleReviews.recommended,
      })
      .from(oneRepMaxHistory)
      .leftJoin(workouts, eq(workouts.id, oneRepMaxHistory.workoutId))
      .leftJoin(cycleReviews, eq(cycleReviews.id, oneRepMaxHistory.reviewId))
      .where(and(eq(oneRepMaxHistory.userId, userId), eq(oneRepMaxHistory.exerciseId, exerciseId)))
      .orderBy(
        asc(sql`coalesce(${workouts.performedOn}, ${oneRepMaxHistory.createdAt}::date)`),
        asc(oneRepMaxHistory.createdAt),
      );

    const workoutIds = rows.flatMap((r) => (r.workoutId ? [r.workoutId] : []));
    const outcomes = new Map<Id, ResultRow['outcome']>();
    if (workoutIds.length) {
      const results = await this.db
        .select({
          workoutId: workoutExerciseResults.workoutId,
          outcome: workoutExerciseResults.outcome,
        })
        .from(workoutExerciseResults)
        .where(
          and(
            inArray(workoutExerciseResults.workoutId, workoutIds),
            eq(workoutExerciseResults.exerciseId, exerciseId),
          ),
        )
        .orderBy(asc(workoutExerciseResults.position));
      // An exercise logged twice in one session: the last entry is the one that set the 1RM.
      for (const r of results) outcomes.set(r.workoutId, r.outcome);
    }

    return rows.map((r) => ({
      value: r.value,
      source: r.source,
      date: r.performedOn ?? isoDate(r.createdAt),
      workout:
        r.workoutId && r.readiness
          ? {
              userProgramId: r.userProgramId,
              readiness: r.readiness,
              block: r.block,
              week: r.week,
              outcome: outcomes.get(r.workoutId) ?? null,
            }
          : null,
      review:
        r.chosen !== null && r.recommended !== null
          ? { chosen: r.chosen, recommended: r.recommended }
          : null,
    }));
  }

  async historyExercises(
    userId: Id,
    since: string,
  ): Promise<{ exerciseId: Id; points: number; recent: number }[]> {
    const [points, done] = await Promise.all([
      this.db
        .select({ exerciseId: oneRepMaxHistory.exerciseId, points: count() })
        .from(oneRepMaxHistory)
        .where(eq(oneRepMaxHistory.userId, userId))
        .groupBy(oneRepMaxHistory.exerciseId),
      this.db
        .select({
          exerciseId: setLogs.exerciseId,
          workouts: sql<number>`count(distinct ${setLogs.workoutId})::int`,
        })
        .from(setLogs)
        .innerJoin(workouts, eq(workouts.id, setLogs.workoutId))
        .where(and(eq(workouts.userId, userId), gte(workouts.performedOn, since)))
        .groupBy(setLogs.exerciseId),
    ]);
    const recent = new Map(done.map((d) => [d.exerciseId, d.workouts]));
    return points.map((p) => ({ ...p, recent: recent.get(p.exerciseId) ?? 0 }));
  }

  async bodyMetrics(userId: Id, range: { from?: string; to?: string }): Promise<BodyMetricPoint[]> {
    const rows = await this.db
      .select({ measuredOn: bodyMetrics.measuredOn, weightKg: bodyMetrics.weightKg })
      .from(bodyMetrics)
      .where(
        and(
          eq(bodyMetrics.userId, userId),
          range.from ? gte(bodyMetrics.measuredOn, range.from) : undefined,
          range.to ? lte(bodyMetrics.measuredOn, range.to) : undefined,
        ),
      )
      .orderBy(asc(bodyMetrics.measuredOn), asc(bodyMetrics.createdAt));
    // Several entries on one day: the last one entered counts (as for today's plan).
    const byDay = new Map<string, number>();
    for (const r of rows) byDay.set(r.measuredOn, r.weightKg);
    return [...byDay].map(([measuredOn, weightKg]) => ({ measuredOn, weightKg }));
  }

  async workoutTotals(
    userId: Id,
    from: string,
    to: string,
  ): Promise<{ workouts: number; tonnage: number }> {
    const inRange = and(
      eq(workouts.userId, userId),
      gte(workouts.performedOn, from),
      lte(workouts.performedOn, to),
    );
    const [counted] = await this.db.select({ n: count() }).from(workouts).where(inRange);
    // The warm-up is not lifted work (W6); totalLoad already holds the body weight of pull-ups.
    const [lifted] = await this.db
      .select({ kg: sql<number>`coalesce(sum(${setLogs.totalLoad} * ${setLogs.reps}), 0)::float8` })
      .from(setLogs)
      .innerJoin(workouts, eq(workouts.id, setLogs.workoutId))
      .where(and(inRange, eq(setLogs.kind, 'working')));
    return {
      workouts: counted?.n ?? 0,
      tonnage: Math.round((lifted?.kg ?? 0) * 10) / 10,
    };
  }

  async workoutDates(userId: Id, from: string, to: string): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ performedOn: workouts.performedOn })
      .from(workouts)
      .where(
        and(
          eq(workouts.userId, userId),
          gte(workouts.performedOn, from),
          lte(workouts.performedOn, to),
        ),
      )
      .orderBy(asc(workouts.performedOn));
    return rows.map((r) => r.performedOn);
  }

  async workouts(
    userId: Id,
    after: WorkoutCursor | null,
    limit: number,
  ): Promise<WorkoutHistoryEntry[]> {
    // Postgres keeps microseconds, the cursor (a JS Date) milliseconds: sort and compare on
    // milliseconds so rows of the same millisecond are ordered by id instead of being skipped.
    const createdMs = sql`date_trunc('milliseconds', ${workouts.createdAt})`;
    const page = await this.db
      .select()
      .from(workouts)
      .where(
        and(
          eq(workouts.userId, userId),
          after
            ? sql`(${workouts.performedOn}, ${createdMs}, ${workouts.id}) < (${after.performedOn}, ${after.createdAt.toISOString()}::timestamptz, ${after.id}::uuid)`
            : undefined,
        ),
      )
      .orderBy(desc(workouts.performedOn), desc(createdMs), desc(workouts.id))
      .limit(limit);
    // Skipped sessions are lines of the feed too ("Арм 2 · пропуск", task 019): on the UTC day
    // they were skipped, in the same order as workouts.
    const skipOn = sql<string>`(${sessionSkips.createdAt} at time zone 'UTC')::date`;
    const skipMs = sql`date_trunc('milliseconds', ${sessionSkips.createdAt})`;
    const skips = await this.db
      .select({
        id: sessionSkips.id,
        performedOn: sql<string>`${skipOn}::text`,
        createdAt: sessionSkips.createdAt,
        userProgramId: sessionSkips.userProgramId,
        sessionId: sessionSkips.sessionId,
        block: sessionSkips.block,
        week: sessionSkips.week,
      })
      .from(sessionSkips)
      .innerJoin(userPrograms, eq(userPrograms.id, sessionSkips.userProgramId))
      .where(
        and(
          eq(userPrograms.userId, userId),
          after
            ? sql`(${skipOn}, ${skipMs}, ${sessionSkips.id}) < (${after.performedOn}, ${after.createdAt.toISOString()}::timestamptz, ${after.id}::uuid)`
            : undefined,
        ),
      )
      .orderBy(desc(skipOn), desc(skipMs), desc(sessionSkips.id))
      .limit(limit);

    const key = (r: { performedOn: string; createdAt: Date; id: string }) =>
      [r.performedOn, String(r.createdAt.getTime()).padStart(16, '0'), r.id].join('|');
    const merged = [
      ...page.map((w) => ({ row: w, skip: false as const, k: key(w) })),
      ...skips.map((s) => ({ row: s, skip: true as const, k: key(s) })),
    ]
      .sort((a, b) => (a.k < b.k ? 1 : a.k > b.k ? -1 : 0))
      .slice(0, limit);
    const shown = merged.flatMap((m) => (m.skip ? [] : [m.row]));
    if (shown.length === 0)
      return merged.map((m) => (m.skip ? skipEntry(m.row) : null)).filter((e) => e !== null);

    const entries = await this.entriesOf(shown);
    return merged.map((m) => (m.skip ? skipEntry(m.row) : entries.get(m.row.id)!));
  }

  /** One of the user's workouts as a line of the feed (to correct it, task 022); null if none. */
  async exerciseWorkouts(userId: Id, exerciseId: Id): Promise<HistoryWorkout[]> {
    const rows = await this.db
      .select({
        workoutId: workouts.id,
        performedOn: workouts.performedOn,
        load: setLogs.load,
        totalLoad: setLogs.totalLoad,
        reps: setLogs.reps,
      })
      .from(setLogs)
      .innerJoin(workouts, eq(workouts.id, setLogs.workoutId))
      .where(
        and(
          eq(workouts.userId, userId),
          eq(setLogs.exerciseId, exerciseId),
          // The history of an exercise is its work; the warm-up says nothing (task 048).
          eq(setLogs.kind, 'working'),
        ),
      )
      .orderBy(asc(workouts.performedOn), asc(workouts.createdAt), asc(setLogs.setIndex));
    const byWorkout = new Map<Id, HistoryWorkout & { sets: HistoryWorkout['sets'][number][] }>();
    for (const r of rows) {
      const w = byWorkout.get(r.workoutId) ?? { performedOn: r.performedOn, sets: [] };
      w.sets.push({ load: r.load, totalLoad: r.totalLoad, reps: r.reps });
      byWorkout.set(r.workoutId, w);
    }
    return [...byWorkout.values()];
  }

  async workout(userId: Id, workoutId: Id): Promise<WorkoutHistoryEntry | null> {
    const rows = await this.db
      .select()
      .from(workouts)
      .where(and(eq(workouts.userId, userId), eq(workouts.id, workoutId)));
    if (rows.length === 0) return null;
    return (await this.entriesOf(rows)).get(workoutId) ?? null;
  }

  /** Workouts with their sets and results, by id (the feed and the single workout). */
  private async entriesOf(
    shown: (typeof workouts.$inferSelect)[],
  ): Promise<Map<Id, WorkoutHistoryEntry>> {
    const ids = shown.map((w) => w.id);
    const [sets, results, records] = await Promise.all([
      this.db
        .select()
        .from(setLogs)
        .where(inArray(setLogs.workoutId, ids))
        .orderBy(asc(setLogs.setIndex)),
      this.db
        .select()
        .from(workoutExerciseResults)
        .where(inArray(workoutExerciseResults.workoutId, ids))
        .orderBy(asc(workoutExerciseResults.position)),
      this.db
        .select({ workoutId: workoutRecords.workoutId, exerciseId: workoutRecords.exerciseId })
        .from(workoutRecords)
        .where(inArray(workoutRecords.workoutId, ids)),
    ]);

    const entries = new Map(
      shown
        .map((w) => {
          // Each exercise has its place in the workout (set_logs.position, task 016; filled for
          // older sets from their result). The result of a slot has the same place; an exercise
          // added during the workout, or done in a free one, has none.
          const byPlace = new Map<number, WorkoutHistoryEntry['exercises'][number]>();
          for (const s of sets.filter((x) => x.workoutId === w.id)) {
            const entry = byPlace.get(s.position) ?? {
              exerciseId: s.exerciseId,
              sets: [],
              result: null,
              isPr: false,
            };
            entry.sets.push({
              id: s.id,
              load: s.load,
              totalLoad: s.totalLoad,
              reps: s.reps,
              restSeconds: s.restSeconds,
              kind: s.kind,
            });
            byPlace.set(s.position, entry);
          }
          for (const r of results.filter((x) => x.workoutId === w.id)) {
            // A slot done with no sets still shows its result.
            const entry = byPlace.get(r.position) ?? {
              exerciseId: r.exerciseId,
              sets: [],
              result: null,
              isPr: false,
            };
            entry.result = {
              outcome: r.outcome,
              missedReps: r.missedReps,
              oneRepMaxBefore: r.oneRepMaxBefore,
              oneRepMaxAfter: r.oneRepMaxAfter,
            };
            byPlace.set(r.position, entry);
          }
          const exercises = [...byPlace.entries()].sort(([a], [b]) => a - b).map(([, e]) => e);
          // Any exercise can hold a record, an added or a free one too (task 058).
          const left = new Set(
            records.filter((r) => r.workoutId === w.id).map((r) => r.exerciseId),
          );
          for (const e of exercises) e.isPr = left.delete(e.exerciseId);
          const tonnage = exercises
            .flatMap((e) => e.sets)
            .filter((s) => s.kind === 'working')
            .reduce((sum, s) => sum + s.totalLoad * s.reps, 0);
          return {
            durationMinutes: w.durationMinutes,
            tonnage: Math.round(tonnage * 10) / 10,
            id: w.id,
            kind: w.kind,
            notes: w.notes,
            performedOn: w.performedOn,
            createdAt: w.createdAt,
            userProgramId: w.userProgramId,
            sessionId: w.sessionId,
            readiness: w.readiness,
            block: w.block,
            week: w.week,
            exercises,
          };
        })
        .map((e) => [e.id, e] as const),
    );
    return entries;
  }
}

/** A skipped session as a line of the feed. */
function skipEntry(s: {
  id: string;
  performedOn: string;
  createdAt: Date;
  userProgramId: string;
  sessionId: string;
  block: number;
  week: number;
}): WorkoutHistoryEntry {
  return {
    id: s.id,
    kind: 'skip',
    notes: null,
    durationMinutes: null,
    tonnage: 0,
    performedOn: s.performedOn,
    createdAt: s.createdAt,
    userProgramId: s.userProgramId,
    sessionId: s.sessionId,
    readiness: null,
    block: s.block,
    week: s.week,
    exercises: [],
  };
}
