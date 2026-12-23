import {
  bestOneRepMax,
  evaluateSession,
  isPersonalRecord,
  needsWeight,
  restToStore,
  totalLoadOf,
  type PerformedSet,
  type PlannedSlotRef,
  type Readiness,
} from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { ExerciseInfo } from './catalog-reader.port.js';
import {
  BodyweightRequiredError,
  EmptyWorkoutError,
  SessionNotAvailableError,
  UnknownExerciseError,
  UnknownSessionExerciseError,
} from './errors.js';
import { OneRepMax, type ResultOutcome } from './one-rep-max.js';
import type { SessionPlan } from './session-plan.js';
import { SlotLoads, type SlotLoadChange, type SlotLoadSuggestion } from './slot-load.js';
import type { UserProgram } from './user-program.js';

export interface LoggedSet {
  /** Weight on the bar / belt (added weight for pull-ups and dips). */
  load: number;
  reps: number;
  /** Rest before the set, as the notebook timed it; kept only within bounds (restToStore). */
  restSeconds?: number | null;
  /** A warm-up set (task 048, W6): kept, but no calculation counts it. Working by default. */
  kind?: SetKind;
}

export type SetKind = 'working' | 'warmup';

export interface LoggedExercise {
  /** The slot it was done in; absent for an exercise added during the workout (task 016). */
  sessionExerciseId?: Id;
  /** The exercise actually done: the slot's, an alternative or any other from the catalogue. */
  exerciseId: Id;
  sets: LoggedSet[];
}

export interface WorkoutInput {
  /** Idempotency key from the client: one key, one workout (task 007). */
  clientId: Id;
  sessionId: Id;
  readiness: Readiness;
  performedOn: string;
  notes?: string;
  /** In the order they were done. A slot left out was not done. */
  exercises: LoggedExercise[];
}

/** A workout outside any programme (SPEC notebook F1). */
export type FreeWorkoutInput = Omit<WorkoutInput, 'sessionId' | 'readiness'> & {
  readiness?: Readiness;
  /** Started from «моя тренировка» (task 037): its slots move their own weights. */
  sourceSessionId?: Id;
};

export interface SetRecord {
  exerciseId: Id;
  /** The template slot; null for an own slot, an added exercise and in a free workout. */
  sessionExerciseId: Id | null;
  /** The athlete's own slot (their version, task 017); null otherwise. */
  addedSlotId: Id | null;
  /** Place of the exercise in the workout. */
  position: number;
  setIndex: number;
  load: number;
  /** load + body weight for weighted body-weight lifts. */
  totalLoad: number;
  reps: number;
  restSeconds: number | null;
  /** Only when the planned exercise was done (not a swap). */
  plannedLoad: number | null;
  plannedRepsMin: number | null;
  kind: SetKind;
}

/** A set beat the best 1RM estimate the exercise had before (task 048, W8). */
export interface PersonalRecord {
  exerciseId: Id;
  /** The estimate of the best set, rounded like a 1RM. */
  oneRepMax: number;
}

/** What else the use case knows when logging (task 048). */
export interface LogExtras {
  /** The best 1RM estimate of each exercise in the athlete's working sets before; none — new. */
  bestBefore?: ReadonlyMap<Id, number>;
  durationMinutes?: number | null;
}

export interface ExerciseResult {
  exerciseId: Id;
  /** Place of the exercise in the workout (the same as its sets'). */
  position: number;
  outcome: ResultOutcome;
  missedReps: number;
  oneRepMaxBefore: number | null;
  oneRepMaxAfter: number | null;
  /** A double / linear slot (task 032): the weight of the next session and why; else null. */
  nextLoad: number | null;
  suggestion: SlotLoadSuggestion | null;
  /** A personal record in this exercise (W8); on the first result of the exercise only. */
  isPr: boolean;
}

export type WorkoutKind = 'program' | 'free';

/** A notebook open longer than this is a forgotten one: its start says nothing. */
const MAX_WORKOUT_MINUTES = 6 * 60;
/** Seconds a set takes, for the duration without a start (core DEFAULT_DURATION_SETTINGS). */
const SET_SECONDS = 40;

/**
 * How long the workout took (task 048, W9): from the opening of the notebook to now; without a
 * usable start, the rests timed between the sets plus the sets themselves; null without either.
 */
export function workoutDuration(
  startedAt: string | undefined,
  sets: readonly Pick<SetRecord, 'restSeconds'>[],
  now: Date,
): number | null {
  const start = startedAt ? Date.parse(startedAt) : NaN;
  const minutes = (now.getTime() - start) / 60_000;
  if (Number.isFinite(minutes) && minutes > 0 && minutes <= MAX_WORKOUT_MINUTES)
    return Math.max(1, Math.round(minutes));
  const rests = sets.map((s) => s.restSeconds).filter((r): r is number => r !== null);
  if (rests.length === 0) return null;
  const seconds = rests.reduce((a, b) => a + b, 0) + sets.length * SET_SECONDS;
  return Math.max(1, Math.round(seconds / 60));
}

/**
 * A recorded workout: what was done against the plan the server computed, and what that does
 * to each lift's 1RM. The notebook may change it freely (task 016): another exercise in a slot,
 * exercises added or left out, other sets, another order. Only slots get a result and may
 * change a 1RM; added exercises and free workouts never do (SPEC F1, F2). Readiness is stored
 * only; it doesn't change anything yet.
 */
export class WorkoutLog {
  private constructor(
    readonly kind: WorkoutKind,
    readonly clientId: Id,
    readonly userProgramId: Id | null,
    readonly sessionId: Id | null,
    readonly performedOn: string,
    readonly readiness: Readiness,
    readonly block: number | null,
    readonly week: number | null,
    readonly bodyweightKg: number | null,
    readonly notes: string | undefined,
    readonly sets: readonly SetRecord[],
    readonly results: readonly ExerciseResult[],
    /** New stored 1RM per exercise (only the ones that change). */
    readonly oneRepMaxUpdates: ReadonlyMap<Id, number>,
    /** The plan it was logged against, for "remember in the programme" (task 017). */
    readonly plannedSlots: readonly PlannedSlotRef[] | null,
    /** What the session did to the weights of its double / linear slots (task 032). */
    readonly slotLoadChanges: readonly SlotLoadChange[],
    /** One per exercise that beat its best estimate (task 048, W8). */
    readonly records: readonly PersonalRecord[] = [],
    readonly durationMinutes: number | null = null,
  ) {}

  /** Kilograms lifted in the working sets, body weight included for pull-ups and dips (W9). */
  get tonnage(): number {
    const sum = this.sets
      .filter((s) => s.kind === 'working')
      .reduce((total, s) => total + s.totalLoad * s.reps, 0);
    return Math.round(sum * 10) / 10;
  }

  /**
   * The records of these sets against the best estimates before: one per exercise, of its best
   * working set (core isPersonalRecord). The first time an exercise is done is never a record.
   */
  static recordsOf(
    sets: readonly Pick<SetRecord, 'exerciseId' | 'totalLoad' | 'reps' | 'kind'>[],
    bestBefore: ReadonlyMap<Id, number>,
  ): PersonalRecord[] {
    const best = new Map<Id, { set: PerformedSet; e1rm: number }>();
    for (const s of sets) {
      if (s.kind !== 'working') continue;
      const set = { load: s.totalLoad, reps: s.reps };
      const e1rm = bestOneRepMax([set]);
      if (e1rm > (best.get(s.exerciseId)?.e1rm ?? 0)) best.set(s.exerciseId, { set, e1rm });
    }
    const records: PersonalRecord[] = [];
    for (const [exerciseId, { set, e1rm }] of best)
      if (isPersonalRecord(set, bestBefore.get(exerciseId) ?? null))
        records.push({ exerciseId, oneRepMax: OneRepMax.round(e1rm) });
    return records;
  }

  /** The results with isPr on the first result of each exercise that set a record. */
  static markRecords(
    results: readonly ExerciseResult[],
    records: readonly PersonalRecord[],
  ): ExerciseResult[] {
    const left = new Set(records.map((r) => r.exerciseId));
    return results.map((r) => {
      const isPr = left.delete(r.exerciseId);
      return { ...r, isPr };
    });
  }

  /** The exercise behind an id; any exercise of the catalogue can be done (task 016). */
  private static exercise(
    exercises: ReadonlyMap<Id, ExerciseInfo>,
    id: Id,
    bodyweight: number | null,
  ): ExerciseInfo {
    const exercise = exercises.get(id);
    if (!exercise) throw new UnknownExerciseError(id);
    if (exercise.bodyweightLoaded && bodyweight === null) throw new BodyweightRequiredError();
    return exercise;
  }

  private static setsOf(
    logged: LoggedExercise,
    exercise: ExerciseInfo,
    position: number,
    bodyweight: number | null,
    planned: {
      sessionExerciseId: Id | null;
      addedSlotId?: Id;
      plannedLoad: number | null;
      repsMin: number | null;
    } | null,
  ): SetRecord[] {
    return logged.sets.map((s, setIndex) => ({
      exerciseId: exercise.id,
      sessionExerciseId: planned?.sessionExerciseId ?? null,
      addedSlotId: planned?.addedSlotId ?? null,
      position,
      setIndex,
      load: s.load,
      totalLoad: totalLoadOf(exercise, s.load, bodyweight ?? undefined),
      reps: s.reps,
      restSeconds: restToStore(s.restSeconds),
      plannedLoad: planned?.plannedLoad ?? null,
      plannedRepsMin: planned?.repsMin ?? null,
      kind: s.kind ?? 'working',
    }));
  }

  /** The working sets: the warm-up counts for nothing (W6). */
  private static working(sets: readonly SetRecord[]): SetRecord[] {
    return sets.filter((s) => s.kind === 'working');
  }

  /**
   * The sets that may move a 1RM or a slot's weight (task 061): a set with a bar, dumbbells, a
   * machine and the like at 0 kg is a weight not typed, which an old client may still send; it is
   * kept, but it says nothing about the lift.
   */
  static weighted<T extends { load: number }>(
    exercise: Pick<ExerciseInfo, 'equipment' | 'bodyweightLoaded'>,
    sets: readonly T[],
  ): T[] {
    return needsWeight(exercise) ? sets.filter((s) => s.load > 0) : [...sets];
  }

  /** A workout needs a working set with a rep in it (task 061). */
  private static assertNotEmpty(sets: readonly SetRecord[]): void {
    if (!sets.some((s) => s.kind === 'working' && s.reps >= 1)) throw new EmptyWorkoutError();
  }

  static record(
    userProgram: UserProgram,
    plan: SessionPlan,
    input: WorkoutInput,
    /** Every exercise the workout names (the use case loads them from the catalogue). */
    exercises: ReadonlyMap<Id, ExerciseInfo>,
    extras: LogExtras = {},
  ): WorkoutLog {
    if (plan.sessionId !== input.sessionId) throw new SessionNotAvailableError();
    const bodyweight = plan.bodyweight;

    // Updated as we go: an exercise logged twice sees the first entry's result.
    const oneRepMaxes = new Map(plan.oneRepMaxes);
    const updates = new Map<Id, number>();
    const sets: SetRecord[] = [];
    const results: ExerciseResult[] = [];
    const slotLoads = new Map(plan.slotLoads);
    const slotLoadChanges: SlotLoadChange[] = [];

    input.exercises.forEach((logged, position) => {
      const exercise = WorkoutLog.exercise(exercises, logged.exerciseId, bodyweight);
      if (logged.sessionExerciseId === undefined) {
        // Added during the workout: its sets are kept, it has no plan and no result (F2).
        sets.push(...WorkoutLog.setsOf(logged, exercise, position, bodyweight, null));
        return;
      }
      const planned = plan.slot(logged.sessionExerciseId);
      if (!planned) throw new UnknownSessionExerciseError(logged.sessionExerciseId);
      if (planned.source === 'added') {
        // An own slot: an accessory without a plan — kept like an added exercise (F2).
        sets.push(
          ...WorkoutLog.setsOf(logged, exercise, position, bodyweight, {
            sessionExerciseId: null,
            addedSlotId: planned.sessionExerciseId,
            plannedLoad: null,
            repsMin: null,
          }),
        );
        return;
      }
      const swapped = exercise.id !== planned.exercise.id;
      const recorded = WorkoutLog.setsOf(logged, exercise, position, bodyweight, {
        sessionExerciseId: planned.sessionExerciseId,
        plannedLoad: swapped ? null : planned.prescribedLoad,
        repsMin: planned.repsMin,
      });
      sets.push(...recorded);
      const worked = WorkoutLog.working(recorded);
      const working = WorkoutLog.weighted(exercise, worked);
      if (worked.length > 0 && working.length === 0) {
        // Every working set without its weight: kept, no outcome to judge and nothing to move.
        const current = oneRepMaxes.get(exercise.id) ?? null;
        results.push({
          exerciseId: exercise.id,
          position,
          outcome: 'firstSession',
          missedReps: 0,
          oneRepMaxBefore: current,
          oneRepMaxAfter: current,
          nextLoad: null,
          suggestion: null,
          isPr: false,
        });
        return;
      }

      const change = OneRepMax.afterSession({
        current: oneRepMaxes.get(exercise.id) ?? null,
        planned,
        role: planned.role,
        modified: planned.modifiers !== null,
        method: plan.method,
        swapped,
        performed: working.map((s) => ({ load: s.totalLoad, reps: s.reps })),
      });
      if (change.changed && change.after !== null) {
        oneRepMaxes.set(exercise.id, change.after);
        updates.set(exercise.id, change.after);
      }
      // A double / linear slot: its own weight moves (task 032), only with the exercise the plan
      // names — a one-off swap keeps the slot's weight; a slot logged twice sees the first time.
      const rule = plan.weightRules.get(planned.sessionExerciseId);
      const load =
        rule && !swapped
          ? SlotLoads.afterSession({
              slotId: planned.sessionExerciseId,
              rule,
              current: slotLoads.get(planned.sessionExerciseId) ?? null,
              exercise,
              sets: working.map((s) => ({ load: s.load, reps: s.reps })),
              dumbbellStep: plan.dumbbellStep,
            })
          : null;
      if (load) {
        slotLoads.set(load.slotId, load.after);
        slotLoadChanges.push(load);
      }
      results.push({
        exerciseId: exercise.id,
        position,
        outcome: change.outcome,
        missedReps: change.missedReps,
        oneRepMaxBefore: change.before,
        oneRepMaxAfter: change.after,
        nextLoad: load?.nextLoad ?? null,
        suggestion: load?.suggestion ?? null,
        isPr: false,
      });
    });
    WorkoutLog.assertNotEmpty(sets);
    const records = WorkoutLog.recordsOf(sets, extras.bestBefore ?? new Map());

    const { block, week } = userProgram.position;
    return new WorkoutLog(
      'program',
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
      WorkoutLog.markRecords(results, records),
      updates,
      plan.slotRefs,
      slotLoadChanges,
      records,
      extras.durationMinutes ?? null,
    );
  }

  /**
   * A free workout (SPEC F1): its sets go to history and to "в прошлый раз"; no programme, no
   * week and never a 1RM change, not even a first one. Started from «моя тренировка», its slots
   * get results with the weight of the next time (046).
   */
  static recordFree(
    input: FreeWorkoutInput,
    exercises: ReadonlyMap<Id, ExerciseInfo>,
    bodyweight: number | null,
    /** The plan of «моя тренировка» it was started from (task 037); its weights move. */
    plan: SessionPlan | null = null,
    extras: LogExtras = {},
  ): WorkoutLog {
    // A slot of «моя тренировка» done with its own exercise keeps the slot and its plan on the
    // sets, so a correction (018) knows the weight it moved (046).
    const slotOf = (logged: FreeWorkoutInput['exercises'][number]) => {
      const planned = logged.sessionExerciseId ? plan?.slot(logged.sessionExerciseId) : undefined;
      return planned && planned.source !== 'added' && planned.exercise.id === logged.exerciseId
        ? planned
        : undefined;
    };
    const sets = input.exercises.flatMap((logged, position) => {
      const planned = slotOf(logged);
      return WorkoutLog.setsOf(
        logged,
        WorkoutLog.exercise(exercises, logged.exerciseId, bodyweight),
        position,
        bodyweight,
        planned
          ? {
              sessionExerciseId: planned.sessionExerciseId,
              plannedLoad: planned.prescribedLoad,
              repsMin: planned.repsMin,
            }
          : null,
      );
    });
    // Weights of «моя тренировка»: only the slot's own exercise moves its weight (032), and each
    // such slot gets a result like a programme's, with the weight of the next time (046). The
    // 1RM is never touched: before and after stay null.
    const slotLoads = new Map(plan?.slotLoads);
    const slotLoadChanges: SlotLoadChange[] = [];
    const results: ExerciseResult[] = [];
    if (plan)
      input.exercises.forEach((logged, position) => {
        const planned = slotOf(logged);
        const exercise = exercises.get(logged.exerciseId);
        if (!planned || !exercise) return;
        // The warm-up counts for nothing (W6), nor does a weight not typed (061).
        const working = WorkoutLog.weighted(
          exercise,
          logged.sets.filter((s) => (s.kind ?? 'working') === 'working'),
        );
        const rule = plan.weightRules.get(planned.sessionExerciseId);
        const change = rule
          ? SlotLoads.afterSession({
              slotId: planned.sessionExerciseId,
              rule,
              current: slotLoads.get(planned.sessionExerciseId) ?? null,
              exercise,
              sets: working.map((s) => ({ load: s.load, reps: s.reps })),
              dumbbellStep: plan.dumbbellStep,
            })
          : null;
        if (change) {
          slotLoads.set(change.slotId, change.after);
          slotLoadChanges.push(change);
        }
        const { outcome, missedReps } =
          planned.repsMin === null
            ? { outcome: 'firstSession' as const, missedReps: 0 }
            : evaluateSession(
                { sets: planned.sets, repsMin: planned.repsMin },
                working.map((s) => s.reps),
              );
        results.push({
          exerciseId: exercise.id,
          position,
          outcome,
          missedReps,
          oneRepMaxBefore: null,
          oneRepMaxAfter: null,
          nextLoad: change?.nextLoad ?? null,
          suggestion: change?.suggestion ?? null,
          isPr: false,
        });
      });
    WorkoutLog.assertNotEmpty(sets);
    // A record is a fact of the sets, so a free workout can set one too (W8).
    const records = WorkoutLog.recordsOf(sets, extras.bestBefore ?? new Map());
    return new WorkoutLog(
      'free',
      input.clientId,
      null,
      null,
      input.performedOn,
      input.readiness ?? 'green',
      null,
      null,
      bodyweight,
      input.notes,
      sets,
      WorkoutLog.markRecords(results, records),
      new Map(),
      null,
      slotLoadChanges,
      records,
      extras.durationMinutes ?? null,
    );
  }
}
