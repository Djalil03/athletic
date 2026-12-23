import { bestOneRepMax, totalLoadOf, type Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { ATHLETE_SETTINGS, type AthleteSettings } from '../domain/athlete-settings.port.js';
import {
  CATALOG_READER,
  type CatalogReader,
  type ExerciseInfo,
} from '../domain/catalog-reader.port.js';
import { UnknownSetError, WorkoutLockedError, WorkoutNotFoundError } from '../domain/errors.js';
import {
  TRAINING_UNIT_OF_WORK,
  type LoggedWorkout,
  type TrainingRepositories,
  type TrainingUnitOfWork,
} from '../domain/repositories.js';
import { SlotLoads, type SlotLoadChange } from '../domain/slot-load.js';
import type { UserProgram } from '../domain/user-program.js';
import { correctedResult, isEditable } from '../domain/workout-edit.js';
import { WorkoutLog, type ExerciseResult, type PersonalRecord } from '../domain/workout-log.js';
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

/**
 * The double / linear slots this workout last moved (task 032), judged again from the weight it
 * found with the corrected sets, by place in the workout. A slot moved since (a later workout, a
 * rollback answered) keeps its weight.
 */
async function correctSlotLoads(
  repos: TrainingRepositories,
  workout: LoggedWorkout,
  exercises: ReadonlyMap<Id, ExerciseInfo>,
  dumbbellStep: number,
): Promise<Map<number, SlotLoadChange>> {
  const changes = new Map<number, SlotLoadChange>();
  // A free workout started from «моя тренировка» moved the weights of the library row (046).
  const programId = workout.userProgramId ?? (await repos.slotLoads.programOfWorkout(workout.id));
  if (!programId) return changes;
  const loads = await repos.slotLoads.forProgram(programId);
  const running = new Map<Id, SlotLoadChange>();
  for (const entry of workout.exercises) {
    const load = entry.slotId ? loads.get(entry.slotId) : undefined;
    const exercise = exercises.get(entry.exerciseId);
    if (!load || load.workoutId !== workout.id || !exercise) continue;
    const earlier = running.get(load.slotId);
    const change = SlotLoads.afterSession({
      slotId: load.slotId,
      rule: load.rule,
      current: earlier ? earlier.after : load.previous,
      exercise,
      // The warm-up counts for nothing (task 048, W6), nor does a weight not typed (061).
      sets: WorkoutLog.weighted(
        exercise,
        entry.sets.filter((s) => s.kind === 'working'),
      ).map((s) => ({ load: s.load, reps: s.reps })),
      dumbbellStep,
    });
    if (!change) continue;
    running.set(load.slotId, { ...change, before: earlier ? earlier.before : load.previous });
    changes.set(entry.position, change);
  }
  for (const c of running.values()) {
    await repos.slotLoads.save(programId, {
      ...c.after,
      slotId: c.slotId,
      workoutId: workout.id,
      previous: c.before,
      rule: c.rule,
    });
  }
  return changes;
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
    @Inject(ATHLETE_SETTINGS) private readonly settings: AthleteSettings,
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

      const loads = await correctSlotLoads(
        repos,
        workout,
        exercises,
        await this.settings.dumbbellStep(userId),
      );
      const points = await repos.oneRepMaxes.pointsOfWorkout(userId, workout.id);
      // Records again against what came before this workout (SPEC app-v2 7): a set corrected
      // down may not be one any more, one corrected up may become one.
      const records = await restateRecords(repos, userId, workout);
      const results: ExerciseResult[] = [];
      for (const stored of workout.results) {
        const entry = workout.exercises.find((e) => e.position === stored.position);
        if (!entry) {
          results.push(stored);
          continue;
        }
        const working = entry.sets.filter((s) => s.kind === 'working');
        const planned = {
          sets: workout.plannedSlots?.find((p) => p.id === entry.slotId)?.sets ?? working.length,
          repsMin: working[0]?.plannedRepsMin ?? null,
        };
        const point = points.find((p) => p.exerciseId === stored.exerciseId);
        const load = loads.get(stored.position);
        const next = {
          ...correctedResult(
            stored,
            planned,
            (exercises.has(entry.exerciseId)
              ? WorkoutLog.weighted(exercises.get(entry.exerciseId)!, working)
              : working
            ).map((s) => ({ load: s.totalLoad, reps: s.reps })),
            point !== undefined,
          ),
          ...(load && { nextLoad: load.nextLoad, suggestion: load.suggestion }),
        };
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
      // On the first result of the exercise, as when it was logged.
      return { workoutId: workout.id, results: WorkoutLog.markRecords(results, records) };
    });
  }
}

/**
 * The records of a corrected or deleted workout's exercises, restated over it (while still there)
 * and every later workout against what came before (task 058): a set corrected down hands its
 * record back, a later set beats a lower best. Returns those of the workout itself.
 */
async function restateRecords(
  repos: TrainingRepositories,
  userId: Id,
  workout: { id: Id; performedOn: string; createdAt: Date; exercises: { exerciseId: Id }[] },
): Promise<PersonalRecord[]> {
  const ids = [...new Set(workout.exercises.map((e) => e.exerciseId))];
  const best = await repos.workouts.bestOneRepMaxes(userId, ids, {
    workoutId: workout.id,
    performedOn: workout.performedOn,
    createdAt: workout.createdAt,
  });
  let own: PersonalRecord[] = [];
  for (const later of await repos.workouts.workingSetsFrom(userId, ids, workout)) {
    const records = WorkoutLog.recordsOf(
      later.sets.map((s) => ({ ...s, kind: 'working' as const })),
      best,
    );
    await repos.workouts.setRecords(later.workoutId, ids, records);
    if (later.workoutId === workout.id) own = records;
    for (const s of later.sets) {
      const e1rm = bestOneRepMax([{ load: s.totalLoad, reps: s.reps }]);
      if (e1rm > (best.get(s.exerciseId) ?? 0)) best.set(s.exerciseId, e1rm);
    }
  }
  return own;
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
      // The weights it set in double / linear slots go back to what it found (task 032) — for a
      // free workout from «моя тренировка», those of the library row (046).
      const programId =
        workout.userProgramId ?? (await repos.slotLoads.programOfWorkout(workout.id));
      if (programId) {
        for (const load of (await repos.slotLoads.forProgram(programId)).values()) {
          if (load.workoutId !== workout.id) continue;
          if (load.previous === null) await repos.slotLoads.delete(programId, load.slotId);
          else
            await repos.slotLoads.save(programId, {
              ...load.previous,
              slotId: load.slotId,
              workoutId: null,
              previous: null,
              rule: load.rule,
            });
        }
      }
      await repos.workouts.delete(workout.id);
      // Its records go with it; the later workouts are measured without it (task 058).
      await restateRecords(repos, userId, workout);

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
