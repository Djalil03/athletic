import { estimateOneRepMax } from '@athletic/core';
import { describe, expect, it } from 'vitest';
import {
  BodyweightRequiredError,
  ExerciseNotAllowedError,
  NotCurrentSessionError,
  UnknownSessionExerciseError,
} from './errors.js';
import { planFor, userProgram } from './fixtures.test-helpers.js';
import { OneRepMax } from './one-rep-max.js';
import type { SessionPlan } from './session-plan.js';
import { WorkoutLog, type LoggedExercise } from './workout-log.js';

const BODYWEIGHT = 80;

const record = (plan: SessionPlan, exercises: LoggedExercise[], sessionId = plan.sessionId) =>
  WorkoutLog.record(userProgram(), plan, {
    clientId: 'client-1',
    sessionId,
    readiness: 'green',
    performedOn: '2026-10-21',
    exercises,
  });

/** Every planned set of the slot at the prescribed load with `reps` each. */
const asPlanned = (plan: SessionPlan, slotId: string, reps: number): LoggedExercise => {
  const slot = plan.slot(slotId)!;
  return {
    sessionExerciseId: slotId,
    exerciseId: slot.exercise.id,
    sets: Array.from({ length: slot.sets }, () => ({ load: slot.prescribedLoad!, reps })),
  };
};

describe('WorkoutLog.record', () => {
  // Session A: pull-up (1RM 120 incl. body weight) and dip (no 1RM yet); 3 × 5 each.
  const plan = planFor(userProgram(), { 'pull-up': 120 }, BODYWEIGHT);

  it('rejects a session other than the planned one', () => {
    expect(() => record(plan, [], 'session-b')).toThrow(NotCurrentSessionError);
  });

  it('rejects a slot that is not in the session', () => {
    const entry = { sessionExerciseId: 'b1', exerciseId: 'leg-press', sets: [] };
    expect(() => record(plan, [entry])).toThrow(UnknownSessionExerciseError);
  });

  it('rejects an exercise that is not allowed in the slot', () => {
    const entry = { sessionExerciseId: 'a1', exerciseId: 'leg-press', sets: [] };
    expect(() => record(plan, [entry])).toThrow(ExerciseNotAllowedError);
  });

  it('needs body weight for weighted pull-ups', () => {
    const noBodyweight = planFor(userProgram(), { 'pull-up': 120 }, null);
    const entry = { sessionExerciseId: 'a1', exerciseId: 'pull-up', sets: [{ load: 10, reps: 5 }] };
    expect(() => record(noBodyweight, [entry])).toThrow(BodyweightRequiredError);
  });

  it('first session defines the 1RM from the performed sets', () => {
    expect(plan.slot('a2')!.needsOneRepMax).toBe(true);
    const log = record(plan, [
      { sessionExerciseId: 'a2', exerciseId: 'dip', sets: [{ load: 40, reps: 5 }] },
    ]);
    const expected = OneRepMax.round(estimateOneRepMax(BODYWEIGHT + 40, 5));
    expect(log.results).toEqual([
      {
        exerciseId: 'dip',
        outcome: 'firstSession',
        missedReps: 0,
        oneRepMaxBefore: null,
        oneRepMaxAfter: expected,
      },
    ]);
    expect(log.oneRepMaxUpdates.get('dip')).toBe(expected);
    expect(log.sets[0]).toMatchObject({ load: 40, totalLoad: BODYWEIGHT + 40, plannedLoad: null });
  });

  it('a big miss lowers the 1RM to what was shown', () => {
    const log = record(plan, [asPlanned(plan, 'a1', 1)]);
    const [result] = log.results;
    expect(result.outcome).toBe('miss');
    expect(result.missedReps).toBe(12);
    expect(result.oneRepMaxAfter).toBeLessThan(120);
    expect(log.oneRepMaxUpdates.get('pull-up')).toBe(result.oneRepMaxAfter);
  });

  it('missing up to 2 reps keeps the 1RM', () => {
    const entry = asPlanned(plan, 'a1', 5);
    entry.sets[0].reps = 3;
    const [result] = record(plan, [entry]).results;
    expect(result).toMatchObject({ outcome: 'nearMiss', oneRepMaxAfter: 120 });
  });

  it('everything done raises the 1RM by 2 %', () => {
    const log = record(plan, [asPlanned(plan, 'a1', 5)]);
    expect(log.results[0]).toMatchObject({ outcome: 'complete', oneRepMaxAfter: 122.4 });
    expect(log.sets.map((s) => s.plannedLoad)).toEqual([
      plan.slot('a1')!.prescribedLoad,
      plan.slot('a1')!.prescribedLoad,
      plan.slot('a1')!.prescribedLoad,
    ]);
  });

  describe('swapped to an alternative that has a 1RM', () => {
    const b = userProgram({ nextSessionPosition: 1 });
    // The weight was picked by eye, so the squat 1RM (150) only goes up, never down.
    const swapTo = (plan: SessionPlan, load: number) =>
      WorkoutLog.record(b, plan, {
        clientId: 'client-2',
        sessionId: plan.sessionId,
        readiness: 'orange',
        performedOn: '2026-10-21',
        exercises: [{ sessionExerciseId: 'b1', exerciseId: 'squat', sets: [{ load, reps: 5 }] }],
      });

    describe.each([
      ['the planned exercise had a 1RM', { 'leg-press': 200, squat: 150 }],
      ['the planned exercise had none', { squat: 150 }],
    ])('when %s', (_, oneRepMaxes) => {
      it('keeps it when the sets show less', () => {
        const log = swapTo(planFor(b, oneRepMaxes, BODYWEIGHT), 100);
        expect(log.results[0]).toMatchObject({
          outcome: 'firstSession',
          oneRepMaxBefore: 150,
          oneRepMaxAfter: 150,
        });
        expect(log.oneRepMaxUpdates.size).toBe(0);
      });

      it('raises it when the sets show more', () => {
        const log = swapTo(planFor(b, oneRepMaxes, BODYWEIGHT), 150);
        const shown = OneRepMax.round(estimateOneRepMax(150, 5));
        expect(shown).toBeGreaterThan(150);
        expect(log.results[0]).toMatchObject({ oneRepMaxBefore: 150, oneRepMaxAfter: shown });
        expect(log.oneRepMaxUpdates.get('squat')).toBe(shown);
      });
    });
  });
});
