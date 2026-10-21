import { totalLoadOf, type Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { CATALOG_READER, type CatalogReader } from '../domain/catalog-reader.port.js';
import { UnknownSetError, WorkoutLockedError, WorkoutNotFoundError } from '../domain/errors.js';
import {
  TRAINING_UNIT_OF_WORK,
  type LoggedWorkout,
  type TrainingRepositories,
  type TrainingUnitOfWork,
} from '../domain/repositories.js';
import type { UserProgram } from '../domain/user-program.js';
import { correctedResult, isEditable } from '../domain/workout-edit.js';
import type { ExerciseResult } from '../domain/workout-log.js';
import { Clock } from './clock.js';

/** What decides whether saved workouts can still be corrected (shared with the feed). */
export interface EditContext {
  active: UserProgram | null;
  reviewed: boolean;
  blockStartedOn: string | null;
  today: string;
}

/**
 * The running programme, whether its current block already has a review, and when that block
 * began: its first workout; with none yet, the programme's start (block 1) or the last workout of
 * the block before.
 */
export async function editContext(
  repos: TrainingRepositories,
  userId: Id,
  today: string,
): Promise<EditContext> {
  const active = await repos.userPrograms.findActive(userId);
  if (!active) return { active: null, reviewed: false, blockStartedOn: null, today };
  const { block } = active.position;
  const reviews = [
    ...(await repos.reviews.pending(active.id)),
    ...(await repos.reviews.decided(active.id)),
  ];
  const dates = await repos.workouts.datesOfBlock(active.id, block);
  const before = block > 0 ? await repos.workouts.datesOfBlock(active.id, block - 1) : null;
  return {
    active,
    reviewed: reviews.some((r) => r.block === block),
    blockStartedOn: dates?.first ?? before?.last ?? active.startedOn,
    today,
  };
}

export interface SetCorrection {
  setLogId: Id;
  load: number;
  reps: number;
}

/** Locks what the workout belongs to, as logging does, and reads it again under the lock. */
async function lockWorkout(
  repos: TrainingRepositories,
  userId: Id,
  workoutId: Id,
): Promise<LoggedWorkout> {
  const found = await repos.workouts.findLogged(userId, workoutId);
  if (!found) throw new WorkoutNotFoundError();
  if (found.userProgramId) await repos.userPrograms.lockOwned(userId, found.userProgramId);
  else await repos.workouts.lockForUser(userId);
  const workout = await repos.workouts.findLogged(userId, workoutId);
  if (!workout) throw new WorkoutNotFoundError();
  return workout;
}

/**
 * Corrects the weight and reps of saved sets and the note (SPEC notebook E1–E2). The outcome and
 * the reps short of each slot are recomputed; a session that set a 1RM (first session) sets it
 * again from the corrected sets — its history point is updated, not added, and the current 1RM
 * only follows when nothing changed it since. Exercises and sets are not added or removed here.
 */
@Injectable()
export class EditWorkout {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
    private readonly clock: Clock,
  ) {}

  async execute(
    userId: Id,
    workoutId: Id,
    input: { sets: SetCorrection[]; notes?: string | null },
    locale: Locale,
  ): Promise<{ workoutId: Id; results: ExerciseResult[] }> {
    return this.uow.transaction(async (repos) => {
      const workout = await lockWorkout(repos, userId, workoutId);
      if (!isEditable(workout, await editContext(repos, userId, this.clock.utcToday()))) {
        throw new WorkoutLockedError();
      }

      const exercises = await this.catalog.exercisesByIds(
        workout.exercises.map((e) => e.exerciseId),
        locale,
      );
      const sets = new Map(
        workout.exercises.flatMap((e) =>
          e.sets.map((s) => [s.id, { set: s, exerciseId: e.exerciseId }]),
        ),
      );
      const changed: { id: Id; load: number; totalLoad: number; reps: number }[] = [];
      for (const c of input.sets) {
        const found = sets.get(c.setLogId);
        if (!found) throw new UnknownSetError(c.setLogId);
        const exercise = exercises.get(found.exerciseId) ?? { bodyweightLoaded: false };
        const totalLoad = totalLoadOf(exercise, c.load, workout.bodyweightKg ?? undefined);
        Object.assign(found.set, { load: c.load, totalLoad, reps: c.reps });
        changed.push({ id: c.setLogId, load: c.load, totalLoad, reps: c.reps });
      }
      await repos.workouts.updateSets(changed);
      if (input.notes !== undefined) await repos.workouts.updateNotes(workout.id, input.notes);

      const points = await repos.oneRepMaxes.pointsOfWorkout(userId, workout.id);
      const results: ExerciseResult[] = [];
      for (const stored of workout.results) {
        const entry = workout.exercises.find((e) => e.position === stored.position);
        if (!entry) {
          results.push(stored);
          continue;
        }
        const planned = {
          sets: workout.plannedSlots?.find((p) => p.id === entry.slotId)?.sets ?? entry.sets.length,
          repsMin: entry.sets[0]?.plannedRepsMin ?? null,
        };
        const point = points.find((p) => p.exerciseId === stored.exerciseId);
        const next = correctedResult(
          stored,
          planned,
          entry.sets.map((s) => ({ load: s.totalLoad, reps: s.reps })),
          point !== undefined,
        );
        await repos.workouts.updateResult(workout.id, stored.position, next);
        results.push({ ...stored, ...next });
        if (point && next.oneRepMaxAfter !== null && next.oneRepMaxAfter !== point.value) {
          await repos.oneRepMaxes.updatePoint(point.id, next.oneRepMaxAfter);
          // The 1RM follows only if this workout made its latest change (E2).
          const [latest] = await repos.oneRepMaxes.lastPoints(userId, stored.exerciseId);
          if (latest?.id === point.id) {
            await repos.oneRepMaxes.setCurrent(userId, stored.exerciseId, next.oneRepMaxAfter);
          }
        }
      }
      return { workoutId: workout.id, results };
    });
  }
}

/**
 * Deletes a saved workout of the current block (SPEC notebook E4): its sets and results go. A 1RM
 * it set as the latest change goes back to the point before (or away, with none). Its session is
 * open again in the current week; in a week already closed it becomes a skip.
 */
@Injectable()
export class DeleteWorkout {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(userId: Id, workoutId: Id): Promise<void> {
    await this.uow.transaction(async (repos) => {
      const workout = await lockWorkout(repos, userId, workoutId);
      const context = await editContext(repos, userId, this.clock.utcToday());
      if (!isEditable(workout, context)) throw new WorkoutLockedError();

      for (const point of await repos.oneRepMaxes.pointsOfWorkout(userId, workout.id)) {
        const [latest, previous] = await repos.oneRepMaxes.lastPoints(userId, point.exerciseId);
        if (latest?.id !== point.id) continue; // a later change stands; the point keeps no workout
        await repos.oneRepMaxes.setCurrent(userId, point.exerciseId, previous?.value ?? null);
        await repos.oneRepMaxes.deletePoint(point.id);
      }
      await repos.workouts.delete(workout.id);

      const up = context.active;
      if (workout.kind !== 'program' || !up || workout.sessionId === null) return;
      const { block, week } = up.position;
      if (workout.block === block && workout.week === week) {
        up.restartWeek(await repos.workouts.firstOfWeek(up.id, block, week));
        await repos.userPrograms.save(up);
      } else if (workout.block !== null && workout.week !== null) {
        // The week closed after it (by itself or "next week"): its place is a skip now.
        await repos.skips.add(up.id, workout.block, workout.week, [workout.sessionId]);
      }
    });
  }
}
