import { totalLoadOf, type Readiness } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import {
  BodyweightRequiredError,
  ExerciseNotAllowedError,
  SessionNotAvailableError,
  UnknownSessionExerciseError,
} from './errors.js';
import { OneRepMax, type ResultOutcome } from './one-rep-max.js';
import type { SessionPlan } from './session-plan.js';
import type { UserProgram } from './user-program.js';

export interface LoggedExercise {
  sessionExerciseId: Id;
  /** The exercise actually done (may be an alternative). */
  exerciseId: Id;
  /** Weight on the bar / belt (added weight for pull-ups and dips) × reps. */
  sets: { load: number; reps: number }[];
}

export interface WorkoutInput {
  /** Idempotency key from the client: one key, one workout (task 007). */
  clientId: Id;
  sessionId: Id;
  readiness: Readiness;
  performedOn: string;
  notes?: string;
  exercises: LoggedExercise[];
}

export interface SetRecord {
  exerciseId: Id;
  setIndex: number;
  load: number;
  /** load + body weight for weighted body-weight lifts. */
  totalLoad: number;
  reps: number;
  /** Only when the planned exercise was done (not a swap). */
  plannedLoad: number | null;
  plannedRepsMin: number;
}

export interface ExerciseResult {
  exerciseId: Id;
  outcome: ResultOutcome;
  missedReps: number;
  oneRepMaxBefore: number | null;
  oneRepMaxAfter: number | null;
}

/**
 * A recorded workout: what was done against the plan the server computed, and what that does
 * to each lift's 1RM. Readiness is stored only; it doesn't change anything yet.
 */
export class WorkoutLog {
  private constructor(
    readonly clientId: Id,
    readonly userProgramId: Id,
    readonly sessionId: Id,
    readonly performedOn: string,
    readonly readiness: Readiness,
    readonly block: number,
    readonly week: number,
    readonly bodyweightKg: number | null,
    readonly notes: string | undefined,
    readonly sets: readonly SetRecord[],
    readonly results: readonly ExerciseResult[],
    /** New stored 1RM per exercise (only the ones that change). */
    readonly oneRepMaxUpdates: ReadonlyMap<Id, number>,
  ) {}

  static record(userProgram: UserProgram, plan: SessionPlan, input: WorkoutInput): WorkoutLog {
    if (plan.sessionId !== input.sessionId) throw new SessionNotAvailableError();
    const bodyweight = plan.bodyweight;

    // Updated as we go: an exercise logged twice sees the first entry's result.
    const oneRepMaxes = new Map(plan.oneRepMaxes);
    const updates = new Map<Id, number>();
    const sets: SetRecord[] = [];
    const results: ExerciseResult[] = [];

    for (const logged of input.exercises) {
      const planned = plan.slot(logged.sessionExerciseId);
      if (!planned) throw new UnknownSessionExerciseError(logged.sessionExerciseId);
      const allowed = [planned.exercise.id, ...planned.alternatives.map((a) => a.id)];
      if (!allowed.includes(logged.exerciseId)) throw new ExerciseNotAllowedError();
      const exercise =
        planned.exercise.id === logged.exerciseId
          ? planned.exercise
          : planned.alternatives.find((a) => a.id === logged.exerciseId)!;
      if (exercise.bodyweightLoaded && bodyweight === null) throw new BodyweightRequiredError();

      const performed = logged.sets.map((s) => ({
        load: totalLoadOf(exercise, s.load, bodyweight ?? undefined),
        reps: s.reps,
      }));
      logged.sets.forEach((s, i) =>
        sets.push({
          exerciseId: exercise.id,
          setIndex: i,
          load: s.load,
          totalLoad: performed[i].load,
          reps: s.reps,
          plannedLoad: planned.exercise.id === exercise.id ? planned.prescribedLoad : null,
          plannedRepsMin: planned.repsMin,
        }),
      );

      const change = OneRepMax.afterSession({
        current: oneRepMaxes.get(exercise.id) ?? null,
        planned,
        role: planned.role,
        modified: planned.modifiers !== null,
        method: plan.method,
        swapped: exercise.id !== planned.exercise.id,
        performed,
      });
      if (change.changed && change.after !== null) {
        oneRepMaxes.set(exercise.id, change.after);
        updates.set(exercise.id, change.after);
      }
      results.push({
        exerciseId: exercise.id,
        outcome: change.outcome,
        missedReps: change.missedReps,
        oneRepMaxBefore: change.before,
        oneRepMaxAfter: change.after,
      });
    }

    const { block, week } = userProgram.position;
    return new WorkoutLog(
      input.clientId,
      userProgram.id,
      input.sessionId,
      input.performedOn,
      input.readiness,
      block,
      week,
      bodyweight,
      input.notes,
      sets,
      results,
      updates,
    );
  }
}
