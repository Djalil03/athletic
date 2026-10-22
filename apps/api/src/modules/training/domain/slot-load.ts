import {
  loadStep,
  nextDoubleLoad,
  nextLinearLoad,
  type LoadSuggestion,
  type StepExercise,
  type WeightRule,
} from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import { NoPendingRollbackError } from './errors.js';

/** A slot's working weight as a double / linear rule left it (task 032). */
export interface SlotLoadState {
  /** The exercise the weight is for: another one in the slot picks its weight again. */
  exerciseId: Id;
  /** kg on the bar / belt (added weight for pull-ups and dips). */
  load: number;
  failuresInRow: number;
  /** "Снизить до … кг?" offered; the weight stays until the athlete agrees. */
  pendingRollback: number | null;
}

export interface SlotLoad extends SlotLoadState {
  slotId: Id;
  /** The workout that set this state; null once the athlete decided on a rollback. */
  workoutId: Id | null;
  /** The state before that workout (null: it was the slot's first). */
  previous: SlotLoadState | null;
  /** The rule that workout was judged by. */
  rule: WeightRule;
}

export type SlotLoadSuggestion = LoadSuggestion | 'start';

/** What a session did to its slot's weight: the new state and, for the result, why. */
export interface SlotLoadChange {
  slotId: Id;
  before: SlotLoadState | null;
  after: SlotLoadState;
  rule: WeightRule;
  nextLoad: number;
  /** start: the first session with the exercise set the weight. */
  suggestion: SlotLoadSuggestion;
}

const repsMinOf = (rule: WeightRule) => (rule.type === 'double' ? rule.repsMin : rule.reps);

/**
 * Weights of double and linear slots (SPEC programs 3, edge cases). The slot keeps the weight of
 * one exercise: with another one done in it, the weight is picked again and the old one is not
 * carried over.
 */
export const SlotLoads = {
  /** The weight the plan goes by: the slot's, when it is for this exercise. */
  usable(load: SlotLoadState | undefined, exerciseId: Id): SlotLoadState | null {
    return load?.exerciseId === exerciseId ? load : null;
  },

  /**
   * After a session of a weight slot. The first one with this exercise sets the start: the
   * heaviest set that reached the bottom of the range (else the heaviest done). Later ones go by
   * core's double / linear rules from the slot's weight; a rollback is only offered. Null when
   * nothing was done that could set a weight.
   */
  afterSession(args: {
    slotId: Id;
    rule: WeightRule;
    current: SlotLoadState | null;
    exercise: StepExercise & { id: Id };
    sets: readonly { load: number; reps: number }[];
    dumbbellStep: number;
  }): SlotLoadChange | null {
    const { slotId, rule, exercise, sets } = args;
    const current = SlotLoads.usable(args.current ?? undefined, exercise.id);
    if (current === null) {
      const done = sets.filter((s) => s.reps > 0);
      const inRange = done.filter((s) => s.reps >= repsMinOf(rule));
      const pool = inRange.length ? inRange : done;
      if (pool.length === 0) return null;
      const load = Math.max(...pool.map((s) => s.load));
      return {
        slotId,
        before: args.current,
        after: { exerciseId: exercise.id, load, failuresInRow: 0, pendingRollback: null },
        rule,
        nextLoad: load,
        suggestion: 'start',
      };
    }
    const input = {
      load: current.load,
      reps: sets.map((s) => s.reps),
      failuresInRow: current.failuresInRow,
      step: loadStep(exercise, { dumbbellStep: args.dumbbellStep }),
    };
    const next =
      rule.type === 'double'
        ? nextDoubleLoad({ ...input, rule })
        : nextLinearLoad({ ...input, rule });
    return {
      slotId,
      before: current,
      after: {
        exerciseId: exercise.id,
        load: next.load,
        failuresInRow: next.failuresInRow,
        pendingRollback: next.rollbackLoad,
      },
      rule,
      nextLoad: next.load,
      suggestion: next.suggestion,
    };
  },

  /**
   * The athlete's answer to "Снизить до … кг?": yes — the rolled-back weight; no — the same one.
   * Either way the failures start again, and the answer stands: editing or deleting the workout
   * that offered it no longer moves the weight.
   */
  decideRollback(load: SlotLoad, accept: boolean): SlotLoad {
    if (load.pendingRollback === null) throw new NoPendingRollbackError();
    return {
      ...load,
      load: accept ? load.pendingRollback : load.load,
      failuresInRow: 0,
      pendingRollback: null,
      workoutId: null,
      previous: null,
    };
  },
};
