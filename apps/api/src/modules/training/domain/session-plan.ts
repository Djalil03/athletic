import {
  autoWarmup,
  DEFAULT_LOAD_STEP_SETTINGS,
  estimateDuration,
  loadStep,
  restTarget,
  warmupSets,
  type Equipment,
  type WarmupSet,
  effectiveRule,
  isWeightRule,
  planExercise,
  planWeight,
  previousBlockLoad,
  type CyclePosition,
  type PlannedSlotRef,
  type OneRepMaxRule,
  type ProgressionMethod,
  type ProgressionRule,
  type WeightRule,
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
import { SlotLoads, type SlotLoadState } from './slot-load.js';
import type { UserProgram } from './user-program.js';

/** One slot of a template session in the plan (field order = the API response). */
export interface PlannedTemplateSlot {
  /** The template slot's id (session_exercises). */
  sessionExerciseId: Id;
  source: 'template';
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
  /** The slot's weight grows by its own rule (task 032): double or linear; null — from the 1RM. */
  weightRule: WeightRule['type'] | null;
  /** A weight slot without a weight for this exercise: pick one for this many reps. */
  pickWeight: { targetReps: number } | null;
  /** "Снизить до … кг?" waiting for the athlete (POST /me/slot-loads/:slotId/rollback). */
  pendingRollback: number | null;
  /** "В прошлый раз": the sets of the last workout (any kind) with this exercise (task 016). */
  lastTime: LastTime | null;
  /** The rest to aim for after a set, seconds (task 048, W7). */
  restTarget: number;
  /** The warm-up that comes by itself (W6): first compound lift on iron from 40 kg; else null. */
  autoWarmup: WarmupSet[] | null;
  /** The best 1RM estimate of the exercise in the athlete's working sets; null the first time. */
  bestOneRepMaxBefore: number | null;
}

/**
 * A slot of the athlete's own (task 017): an accessory with sets only — no reps, no weight,
 * "в прошлый раз" is the guide. Its id is the one in their version (overrides.added).
 */
export interface PlannedOwnSlot extends Omit<
  PlannedTemplateSlot,
  'source' | 'repsMin' | 'repsMax'
> {
  source: 'added';
  repsMin: null;
  repsMax: null;
}

export type PlannedSlot = PlannedTemplateSlot | PlannedOwnSlot;

export interface SessionPlanInput {
  userProgram: UserProgram;
  session: TemplateSession;
  /** Every exercise of the session as the athlete does it (see exerciseIds). */
  exercises: ReadonlyMap<Id, ExerciseInfo>;
  oneRepMaxes: ReadonlyMap<Id, number>;
  bodyweight: number | null;
  /** The progression method of the running variant (decides what a workout does to 1RMs). */
  method: ProgressionMethod;
  /** The 1RM before the last wave-review increment, per exercise. */
  previousOneRepMaxes?: ReadonlyMap<Id, number>;
  /** "В прошлый раз" per exercise. */
  lastTimes?: ReadonlyMap<Id, LastTime>;
  /** Working weights of double / linear slots, by slot id (task 032). */
  slotLoads?: ReadonlyMap<Id, SlotLoadState>;
  /** The athlete's dumbbell step, kg (task 032). */
  dumbbellStep?: number;
  /** The best 1RM estimate per exercise so far (task 048, records). */
  bestOneRepMaxes?: ReadonlyMap<Id, number>;
}

/** Reps a rest target goes by for an own slot, which has no range. */
const OWN_SLOT_REPS = 10;

/**
 * What v2 adds to each planned slot (task 048): the rest target, the warm-up the first lift gets
 * by itself, and the best estimate so far for records.
 */
function withV2(
  slots: readonly Omit<PlannedSlot, 'restTarget' | 'autoWarmup' | 'bestOneRepMaxBefore'>[],
  bestOneRepMaxes: ReadonlyMap<Id, number>,
  dumbbellStep: number,
): PlannedSlot[] {
  return slots.map((slot, index) => {
    const e = slot.exercise;
    const equipment = e.equipment as Equipment[];
    const warm =
      slot.prescribedLoad !== null &&
      autoWarmup(
        { equipment, mechanic: e.mechanic, bodyweightLoaded: e.bodyweightLoaded },
        slot.prescribedLoad,
        index,
      );
    return {
      ...slot,
      restTarget: restTarget({ mechanic: e.mechanic }, slot.repsMin ?? OWN_SLOT_REPS),
      autoWarmup: warm
        ? warmupSets({
            equipment,
            bodyweightLoaded: e.bodyweightLoaded,
            load: slot.prescribedLoad ?? 0,
            step: loadStep(e, { dumbbellStep }),
          })
        : null,
      bestOneRepMaxBefore: bestOneRepMaxes.get(e.id) ?? null,
    } as PlannedSlot;
  });
}

/** Sets/reps of a rule without a 1RM (so the UI can still show "3 × 6–8"). */
function planShape(rule: OneRepMaxRule, position: CyclePosition) {
  const dummy = planExercise(rule, position, {
    oneRepMax: 100,
    exercise: { bodyweightLoaded: false },
  });
  return { sets: dummy.sets, repsMin: dummy.repsMin, repsMax: dummy.repsMax, deload: dummy.deload };
}

/**
 * A session with weights, computed by core from the template, the athlete's version of it
 * (task 017), their 1RMs and body weight. The server is the only one that computes it; logging
 * a workout recomputes it.
 */
export class SessionPlan {
  private constructor(
    readonly session: TemplateSession,
    readonly exercises: readonly PlannedSlot[],
    readonly bodyweight: number | null,
    /** The 1RMs the plan was made from — the "before" values of a workout. */
    readonly oneRepMaxes: ReadonlyMap<Id, number>,
    readonly method: ProgressionMethod,
    /** Weight rules by slot and the weights they planned from — what a workout moves. */
    readonly weightRules: ReadonlyMap<Id, WeightRule>,
    readonly slotLoads: ReadonlyMap<Id, SlotLoadState>,
    readonly dumbbellStep: number,
  ) {}

  /** Exercises the plan needs: every slot's default, its exercise as the athlete does it, alternatives. */
  static exerciseIds(session: TemplateSession, userProgram: UserProgram): Id[] {
    return [
      ...session.exercises.map((s) => s.exerciseId),
      ...userProgram
        .slotsOf(session)
        .flatMap((s) => [s.exerciseId, ...(s.source === 'template' ? s.alternativeIds : [])]),
    ];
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
    slotLoads = new Map(),
    dumbbellStep = DEFAULT_LOAD_STEP_SETTINGS.dumbbellStep,
    bestOneRepMaxes = new Map(),
  }: SessionPlanInput): SessionPlan {
    const weightRules = new Map<Id, WeightRule>();
    const position = userProgram.position;
    const defaults = new Map(session.exercises.map((s) => [s.id, s.exerciseId]));
    const planned: Omit<PlannedSlot, 'restTarget' | 'autoWarmup' | 'bestOneRepMaxBefore'>[] = [];
    for (const slot of userProgram.slotsOf(session)) {
      if (slot.source === 'added') {
        // An exercise since removed from the catalogue drops out of the plan.
        const exercise = exercises.get(slot.exerciseId);
        if (!exercise) continue;
        planned.push({
          sessionExerciseId: slot.id,
          source: 'added',
          exercise,
          alternatives: [],
          role: 'accessory',
          groupId: null,
          modifiers: null,
          sets: slot.rule.sets,
          repsMin: null,
          repsMax: null,
          deload: false,
          needsOneRepMax: false,
          prescribedLoad: null,
          totalLoad: null,
          percent: null,
          belowBodyweight: false,
          oneRepMax: oneRepMaxes.get(exercise.id) ?? null,
          previousLoad: null,
          weightRule: null,
          pickWeight: null,
          pendingRollback: null,
          lastTime: lastTimes.get(exercise.id) ?? null,
        });
        continue;
      }
      // The exercise of their version, or the slot's default if that one has gone.
      const exercise = exercises.get(slot.exerciseId) ?? exercises.get(defaults.get(slot.id)!)!;
      const rule = (effectiveRule(slot, userProgram.variant) ?? Object.values(slot.rules)[0]) as
        ProgressionRule | undefined;
      if (!rule) throw new NoRuleError(slot.id);
      const oneRepMax = oneRepMaxes.get(exercise.id) ?? null;
      const common = {
        sessionExerciseId: slot.id,
        source: 'template' as const,
        exercise,
        alternatives: slot.alternativeIds
          .map((id) => exercises.get(id))
          .filter((x) => x !== undefined),
        role: slot.role,
        groupId: slot.groupId,
        modifiers: slot.modifiers ?? null,
      };

      if (isWeightRule(rule)) {
        // «Просто записывать» (an own programme without progression, task 037): the range only.
        const weights = method.type === 'double' || method.type === 'linear';
        // The slot's own weight, if it is for this exercise; else it is picked again (SPEC 8).
        const load = weights ? SlotLoads.usable(slotLoads.get(slot.id), exercise.id) : null;
        const plan = planWeight(rule, {
          slotLoad: load?.load ?? null,
          exercise,
          bodyweight: bodyweight ?? undefined,
        });
        if (weights) weightRules.set(slot.id, rule);
        planned.push({
          ...common,
          sets: plan.sets,
          repsMin: plan.repsMin,
          repsMax: plan.repsMax,
          deload: false,
          needsOneRepMax: false,
          prescribedLoad: plan.load?.prescribedLoad ?? null,
          totalLoad: plan.load?.totalLoad ?? null,
          percent: null,
          belowBodyweight: false,
          oneRepMax,
          previousLoad: null,
          weightRule: weights ? rule.type : null,
          pickWeight: weights ? plan.pickWeight : null,
          pendingRollback: load?.pendingRollback ?? null,
          lastTime: lastTimes.get(exercise.id) ?? null,
        });
        continue;
      }

      const canPlan = oneRepMax !== null && (!exercise.bodyweightLoaded || bodyweight !== null);
      const plan = canPlan
        ? planExercise(rule, position, { oneRepMax, exercise, bodyweight: bodyweight ?? undefined })
        : null;
      const shape = plan ?? planShape(rule, position);
      const previous = previousOneRepMaxes.get(exercise.id) ?? null;
      const previousLoad =
        plan && slot.role === 'main'
          ? previousBlockLoad(rule, previous, position, {
              exercise,
              bodyweight: bodyweight ?? undefined,
            })
          : null;

      planned.push({
        ...common,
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
        weightRule: null,
        pickWeight: null,
        pendingRollback: null,
        lastTime: lastTimes.get(exercise.id) ?? null,
      });
    }
    return new SessionPlan(
      session,
      withV2(planned, bestOneRepMaxes, dumbbellStep),
      bodyweight,
      oneRepMaxes,
      method,
      weightRules,
      slotLoads,
      dumbbellStep,
    );
  }

  /** About how long the session takes, minutes (H2, core estimateDuration). */
  get durationMinutes(): number {
    return estimateDuration({
      exercises: this.exercises.map((s) => ({
        sets: s.sets,
        reps: s.repsMin ?? OWN_SLOT_REPS,
        mechanic: s.exercise.mechanic,
      })),
      warmup: this.exercises.some((s) => s.autoWarmup !== null),
    });
  }

  get sessionId(): Id {
    return this.session.id;
  }

  get deloadWeek(): boolean {
    const template = this.exercises.filter((p) => p.source === 'template');
    return template.length > 0 && template.every((p) => p.deload);
  }

  slot(sessionExerciseId: Id): PlannedSlot | undefined {
    return this.exercises.find((p) => p.sessionExerciseId === sessionExerciseId);
  }

  /** The plan as core's diffWorkout reads it: kept with the workout (task 017). */
  get slotRefs(): PlannedSlotRef[] {
    return this.exercises.map((p) => ({
      id: p.sessionExerciseId,
      source: p.source,
      exerciseId: p.exercise.id,
      sets: p.sets,
      deload: p.deload,
    }));
  }
}
