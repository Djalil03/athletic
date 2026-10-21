import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import {
  bodyMetrics,
  cycleReviews,
  oneRepMaxHistory,
  setLogs,
  workoutExerciseResults,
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

  async historyExercises(userId: Id): Promise<{ exerciseId: Id; points: number }[]> {
    return this.db
      .select({ exerciseId: oneRepMaxHistory.exerciseId, points: count() })
      .from(oneRepMaxHistory)
      .where(eq(oneRepMaxHistory.userId, userId))
      .groupBy(oneRepMaxHistory.exerciseId);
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
    if (page.length === 0) return [];

    const ids = page.map((w) => w.id);
    const [sets, results] = await Promise.all([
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
    ]);

    return page.map((w) => {
      // set_logs keep no order between exercises (set_index restarts for each one), so sets are
      // grouped by exercise and the order comes from the results' position. Workouts logged
      // before results were stored keep the grouping order.
      const setsOf = new Map<Id, WorkoutHistoryEntry['exercises'][number]['sets']>();
      for (const s of sets.filter((x) => x.workoutId === w.id)) {
        const list = setsOf.get(s.exerciseId) ?? [];
        list.push({ load: s.load, totalLoad: s.totalLoad, reps: s.reps });
        setsOf.set(s.exerciseId, list);
      }
      const exercises: WorkoutHistoryEntry['exercises'] = [];
      for (const r of results.filter((x) => x.workoutId === w.id)) {
        // An exercise logged twice in one session: its sets go with the first entry.
        const taken = exercises.some((e) => e.exerciseId === r.exerciseId);
        exercises.push({
          exerciseId: r.exerciseId,
          sets: taken ? [] : (setsOf.get(r.exerciseId) ?? []),
          result: {
            outcome: r.outcome,
            missedReps: r.missedReps,
            oneRepMaxBefore: r.oneRepMaxBefore,
            oneRepMaxAfter: r.oneRepMaxAfter,
          },
        });
      }
      for (const [exerciseId, list] of setsOf) {
        if (!exercises.some((e) => e.exerciseId === exerciseId)) {
          exercises.push({ exerciseId, sets: list, result: null });
        }
      }
      return {
        id: w.id,
        performedOn: w.performedOn,
        createdAt: w.createdAt,
        userProgramId: w.userProgramId,
        sessionId: w.sessionId,
        readiness: w.readiness,
        block: w.block,
        week: w.week,
        exercises,
      };
    });
  }
}
