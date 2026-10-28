import {
  collectReviewFacts,
  oneRepMaxForIncrement,
  isOneRepMaxRule,
  planExercise,
  recommendReview,
  selectReviewedSlots,
  topWeek,
  type ExerciseLoadProfile,
  type ProgressionMethod,
  type OneRepMaxRule,
  type PlannedSlotRef,
  type Readiness,
  type ReviewFacts,
  type ReviewReason,
  type ReviewSession,
} from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { ProgramTemplate, TemplateSlot } from './catalog-reader.port.js';
import {
  DecisionsIncompleteError,
  IncrementNotAllowedError,
  UnknownReviewExerciseError,
} from './errors.js';
import type { UserProgram } from './user-program.js';

/** Why the recommendation is what it is: core's reasons, plus "no 1RM to add to". */
export type CycleReviewReason = ReviewReason | 'noOneRepMax';

/**
 * The wave review of one main lift after a block (task 010, SPEC R4–R9): the facts, the
 * recommendation, the options and, once decided, the choice. Decided by the athlete, or closed
 * as "keep" (auto) when the next block starts without a decision.
 */
export interface CycleReview {
  id: Id;
  userProgramId: Id;
  /** The block that ended, 0-based. */
  block: number;
  exerciseId: Id;
  /** The main slot whose rule the increment is applied with. */
  sessionExerciseId: Id | null;
  facts: ReviewFacts;
  /** kg; 0 = keep. */
  recommended: number;
  reason: CycleReviewReason;
  /** kg, ascending; a negative one goes back to the weight before the last increment. */
  options: number[];
  chosen: number | null;
  decidedBy: 'user' | 'auto' | null;
  oneRepMaxBefore: number | null;
  oneRepMaxAfter: number | null;
  decidedAt: Date | null;
}

export type NewCycleReview = Omit<
  CycleReview,
  'id' | 'chosen' | 'decidedBy' | 'oneRepMaxAfter' | 'decidedAt'
>;

/** A workout of the block as the review reads it. */
export interface BlockWorkout {
  sessionId: Id | null;
  week: number | null;
  readiness: Readiness;
  /** The plan as it was that day (task 017); null for workouts logged before it was stored. */
  plannedSlots: readonly PlannedSlotRef[] | null;
  sets: {
    exerciseId: Id;
    /** The slot the set was done in; null for added exercises and sets logged before task 016. */
    sessionExerciseId: Id | null;
    load: number;
    reps: number;
    plannedLoad: number | null;
  }[];
}

/** A main lift of the variant to review: the first main slot of each exercise. */
export interface ReviewedSlot {
  slot: TemplateSlot;
  sessionId: Id;
  /** The exercise done in the slot now (the user's choice for an "of choice" slot). */
  exerciseId: Id;
  rule: OneRepMaxRule;
}

/**
 * The main slots of the running variant, one per exercise. Slots with modifiers (a pause) are
 * left out: their sets say nothing about the wave (SPEC R3, section 9). The choice is core's
 * selectReviewedSlots, the same the programme editor marks in its preview.
 */
export function reviewedSlots(template: ProgramTemplate, userProgram: UserProgram): ReviewedSlot[] {
  const variant = userProgram.variant;
  // The slots as the athlete does them (task 017): a replaced main lift is reviewed as main,
  // with the sets of their version; their own slots are accessories and never reviewed.
  const sessions = template.sessions.map((session) =>
    userProgram
      .slotsOf(session)
      .filter((slot) => slot.source === 'template')
      .map((slot) => ({ slot, sessionId: session.id })),
  );
  return selectReviewedSlots(sessions, {
    isMain: ({ slot }) => slot.role === 'main',
    hasModifiers: ({ slot }) => slot.modifiers !== null,
    // Only a 1RM rule has a wave to review (a weight rule never meets waveReview, task 031).
    hasRule: ({ slot }) => {
      const rule = slot.rules[variant];
      return rule !== undefined && isOneRepMaxRule(rule);
    },
    exercise: ({ slot }) => slot.exerciseId,
  }).map(({ slot, sessionId }) => ({
    slot,
    sessionId,
    exerciseId: slot.exerciseId,
    rule: slot.rules[variant] as OneRepMaxRule,
  }));
}

/**
 * Each week of the block for one slot: what was planned and, if logged, what was done. A workout
 * counts for the slot when it is that session in that week; its sets are those of the slot's
 * exercise or one of its alternatives (a swap mid-block still counts, SPEC section 9).
 */
export function blockSessions(
  reviewed: ReviewedSlot,
  position: { block: number; weeksPerBlock: number },
  workouts: readonly BlockWorkout[],
): ReviewSession[] {
  const options = new Set([reviewed.slot.exerciseId, ...reviewed.slot.alternativeIds]);
  return Array.from({ length: position.weeksPerBlock }, (_, week) => {
    // The shape of the week (sets, the lower bound, deload) does not depend on the 1RM.
    const shape = planExercise(
      reviewed.rule,
      { block: position.block, week },
      {
        oneRepMax: 100,
        exercise: { bodyweightLoaded: false },
      },
    );
    const workout = workouts.find((w) => w.sessionId === reviewed.sessionId && w.week === week);
    // The slot's sets, whatever exercise was done in it (task 016); sets logged before the slot
    // was stored are matched by the slot's exercise and alternatives.
    const sets =
      workout?.sets.filter((s) =>
        s.sessionExerciseId !== null
          ? s.sessionExerciseId === reviewed.slot.id
          : options.has(s.exerciseId),
      ) ?? [];
    return {
      deload: shape.deload,
      modified: false,
      planned: {
        // The sets of that day's plan: «4 sets» remembered in week 2 leaves week 1 at 3 (046).
        sets: workout?.plannedSlots?.find((p) => p.id === reviewed.slot.id)?.sets ?? shape.sets,
        repsMin: shape.repsMin,
        load: sets[0]?.plannedLoad ?? null,
      },
      // A skipped session, or the lift left out of it, is "not logged" (SPEC notebook N4, T3).
      logged:
        workout && sets.length > 0
          ? {
              readiness: workout.readiness,
              sets: sets.map((s) => ({ load: s.load, reps: s.reps })),
            }
          : null,
    };
  });
}

/**
 * The increments of the method and 0 (keep). Plus "back to the last weight" — minus the last
 * increment — when the recommendation is to keep and the last review of this lift added one
 * (SPEC R7, default 4). No 1RM: only "keep".
 */
export function reviewOptions(
  method: Extract<ProgressionMethod, { type: 'waveReview' }>,
  recommended: number,
  hasOneRepMax: boolean,
  lastChosen: number | null,
): number[] {
  if (!hasOneRepMax) return [0];
  const options = new Set([0, ...method.increments]);
  if (recommended === 0 && lastChosen !== null && lastChosen > 0) options.add(-lastChosen);
  return [...options].sort((a, b) => a - b);
}

/** The review of one lift: facts from the block's workouts, the recommendation and the options. */
export function buildCycleReview(input: {
  userProgram: UserProgram;
  template: ProgramTemplate;
  method: Extract<ProgressionMethod, { type: 'waveReview' }>;
  reviewed: ReviewedSlot;
  /** The block that ended. */
  block: number;
  workouts: readonly BlockWorkout[];
  oneRepMax: number | null;
  /** What the last review of this lift chose (null without one). */
  lastChosen: number | null;
}): NewCycleReview {
  const { reviewed, block, oneRepMax } = input;
  const facts = collectReviewFacts(
    blockSessions(reviewed, { block, weeksPerBlock: input.template.weeksPerBlock }, input.workouts),
  );
  const { increment, reason } =
    oneRepMax === null
      ? { increment: 0, reason: 'noOneRepMax' as const }
      : recommendReview(facts, input.method);
  return {
    userProgramId: input.userProgram.id,
    block,
    exerciseId: reviewed.exerciseId,
    sessionExerciseId: reviewed.slot.id,
    facts,
    recommended: increment,
    reason,
    options: reviewOptions(input.method, increment, oneRepMax !== null, input.lastChosen),
    oneRepMaxBefore: oneRepMax,
  };
}

/**
 * A decision for every lift of the review, each among its options. Returns exerciseId →
 * increment; throws on an unknown or repeated lift, an option not offered, or a missing lift.
 */
export function checkDecisions(
  pending: readonly CycleReview[],
  decisions: readonly { exerciseId: Id; increment: number }[],
): Map<Id, number> {
  const chosen = new Map<Id, number>();
  for (const d of decisions) {
    const review = pending.find((r) => r.exerciseId === d.exerciseId);
    if (!review || chosen.has(d.exerciseId)) throw new UnknownReviewExerciseError(d.exerciseId);
    if (!review.options.includes(d.increment)) throw new IncrementNotAllowedError(d.exerciseId);
    chosen.set(d.exerciseId, d.increment);
  }
  if (chosen.size < pending.length) throw new DecisionsIncompleteError();
  return chosen;
}

/**
 * The 1RM after a choice: 0 keeps it; an increment makes the heaviest week of the wave exactly
 * that much heavier (core oneRepMaxForIncrement); going back restores the 1RM from before the
 * last increment.
 */
export function oneRepMaxAfterDecision(input: {
  rule: OneRepMaxRule;
  oneRepMax: number | null;
  increment: number;
  exercise: ExerciseLoadProfile;
  bodyweight: number | null;
  /** The 1RM before the last increment (for going back). */
  previousOneRepMax: number | null;
}): number | null {
  const { oneRepMax, increment } = input;
  if (oneRepMax === null || increment === 0) return oneRepMax;
  if (increment < 0) return input.previousOneRepMax ?? oneRepMax;
  return oneRepMaxForIncrement(input.rule, oneRepMax, increment, {
    exercise: input.exercise,
    bodyweight: input.bodyweight ?? undefined,
  });
}

/**
 * What a choice does to the plan, as "Today" shows it: the heaviest week of the wave before and
 * after (added weight for pull-ups / dips). Nulls when there is no 1RM (or no body weight for a
 * weighted lift) to plan from.
 */
export function previewDecision(input: {
  rule: OneRepMaxRule;
  oneRepMax: number | null;
  increment: number;
  exercise: ExerciseLoadProfile;
  bodyweight: number | null;
  previousOneRepMax: number | null;
}): {
  increment: number;
  /** The heaviest week, 0-based (null when there is nothing to plan). */
  week: number | null;
  topWeekLoadBefore: number | null;
  topWeekLoadAfter: number | null;
} {
  const { rule, oneRepMax, increment, exercise, bodyweight } = input;
  const none = { increment, week: null, topWeekLoadBefore: null, topWeekLoadAfter: null };
  if (oneRepMax === null || (exercise.bodyweightLoaded && bodyweight === null)) return none;
  const ctx = { exercise, bodyweight: bodyweight ?? undefined };
  const { position } = topWeek(rule, oneRepMax, ctx);
  const after = oneRepMaxAfterDecision(input) ?? oneRepMax;
  return {
    increment,
    week: position.week,
    topWeekLoadBefore: planExercise(rule, position, { ...ctx, oneRepMax }).load.prescribedLoad,
    topWeekLoadAfter: planExercise(rule, position, { ...ctx, oneRepMax: after }).load
      .prescribedLoad,
  };
}
