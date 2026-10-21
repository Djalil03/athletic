import {
  planExercise,
  previousBlockLoad,
  type CyclePosition,
  type ProgressionMethod,
  type ProgressionRule,
} from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type {
  ExerciseInfo,
  SetModifiers,
  TemplateSession,
  TemplateSlot,
} from './catalog-reader.port.js';
import { NoRuleError } from './errors.js';
import type { LastTime } from './repositories.js';
import type { UserProgram } from './user-program.js';

/** One slot of today's plan (field order = the API response). */
export interface PlannedSlot {
  sessionExerciseId: Id;
  exercise: ExerciseInfo;
  alternatives: ExerciseInfo[];
  role: TemplateSlot['role'];
  groupId: string | null;
  modifiers: SetModifiers | null;
  sets: number;
  repsMin: number;
  repsMax: number;
  deload: boolean;
  /** No 1RM yet (or no body weight for a weighted lift): the user picks the weight. */
  needsOneRepMax: boolean;
  /** kg on the bar / belt. */
  prescribedLoad: number | null;
  totalLoad: number | null;
  /** Share of 1RM, 0..1. */
  percent: number | null;
  belowBodyweight: boolean;
  oneRepMax: number | null;
  /**
   * Main lift: the weight of this week at the 1RM before the last increment — what the
   * lowering hint offers after a clear miss (task 010, SPEC R11); null without an increment.
   */
  previousLoad: number | null;
  /** "В прошлый раз": the sets of the last workout (any kind) with this exercise (task 016). */
  lastTime: LastTime | null;
}

export interface SessionPlanInput {
  userProgram: UserProgram;
  session: TemplateSession;
  /** Every exercise of the session, alternatives included (see exerciseIds). */
  exercises: ReadonlyMap<Id, ExerciseInfo>;
  oneRepMaxes: ReadonlyMap<Id, number>;
  bodyweight: number | null;
  /** The progression method of the running variant (decides what a workout does to 1RMs). */
  method: ProgressionMethod;
  /** The 1RM before the last wave-review increment, per exercise. */
  previousOneRepMaxes?: ReadonlyMap<Id, number>;
  /** "В прошлый раз" per exercise. */
  lastTimes?: ReadonlyMap<Id, LastTime>;
}

/** Sets/reps of a rule without a 1RM (so the UI can still show "3 × 6–8"). */
function planShape(rule: ProgressionRule, position: CyclePosition) {
  const dummy = planExercise(rule, position, {
    oneRepMax: 100,
    exercise: { bodyweightLoaded: false },
  });
  return { sets: dummy.sets, repsMin: dummy.repsMin, repsMax: dummy.repsMax, deload: dummy.deload };
}

/**
 * Today's session with weights, computed by core from the template, the user's 1RMs and body
 * weight. The server is the only one that computes it; logging a workout recomputes it.
 */
export class SessionPlan {
  private constructor(
    readonly session: TemplateSession,
    readonly exercises: readonly PlannedSlot[],
    readonly bodyweight: number | null,
    /** The 1RMs the plan was made from — the "before" values of a workout. */
    readonly oneRepMaxes: ReadonlyMap<Id, number>,
    readonly method: ProgressionMethod,
  ) {}

  /** Exercises the plan needs to know about: every slot's default and alternatives. */
  static exerciseIds(session: TemplateSession): Id[] {
    return session.exercises.flatMap((e) => [e.exerciseId, ...e.alternativeIds]);
  }

  static build({
    userProgram,
    session,
    exercises,
    oneRepMaxes,
    bodyweight,
    method,
    previousOneRepMaxes = new Map(),
    lastTimes = new Map(),
  }: SessionPlanInput): SessionPlan {
    const position = userProgram.position;
    const planned = session.exercises.map((se): PlannedSlot => {
      // A chosen exercise that is no longer among the slot's options falls back to the default.
      const exercise = exercises.get(userProgram.exerciseFor(se)) ?? exercises.get(se.exerciseId)!;
      const rule = se.rules[userProgram.variant] ?? Object.values(se.rules)[0];
      if (!rule) throw new NoRuleError(se.id);
      const oneRepMax = oneRepMaxes.get(exercise.id) ?? null;
      const canPlan = oneRepMax !== null && (!exercise.bodyweightLoaded || bodyweight !== null);

      const plan = canPlan
        ? planExercise(rule, position, { oneRepMax, exercise, bodyweight: bodyweight ?? undefined })
        : null;
      const shape = plan ?? planShape(rule, position);
      const previous = previousOneRepMaxes.get(exercise.id) ?? null;
      const previousLoad =
        plan && se.role === 'main'
          ? previousBlockLoad(rule, previous, position, {
              exercise,
              bodyweight: bodyweight ?? undefined,
            })
          : null;

      return {
        sessionExerciseId: se.id,
        exercise,
        alternatives: se.alternativeIds
          .map((id) => exercises.get(id))
          .filter((x) => x !== undefined),
        role: se.role,
        groupId: se.groupId,
        modifiers: se.modifiers ?? null,
        sets: shape.sets,
        repsMin: shape.repsMin,
        repsMax: shape.repsMax,
        deload: shape.deload,
        needsOneRepMax: plan === null,
        prescribedLoad: plan?.load.prescribedLoad ?? null,
        totalLoad: plan?.load.totalLoad ?? null,
        percent: plan?.load.percent ?? null,
        belowBodyweight: plan?.load.belowBodyweight ?? false,
        oneRepMax,
        previousLoad,
        lastTime: lastTimes.get(exercise.id) ?? null,
      };
    });
    return new SessionPlan(session, planned, bodyweight, oneRepMaxes, method);
  }

  get sessionId(): Id {
    return this.session.id;
  }

  get deloadWeek(): boolean {
    return this.exercises.length > 0 && this.exercises.every((p) => p.deload);
  }

  slot(sessionExerciseId: Id): PlannedSlot | undefined {
    return this.exercises.find((p) => p.sessionExerciseId === sessionExerciseId);
  }
}
