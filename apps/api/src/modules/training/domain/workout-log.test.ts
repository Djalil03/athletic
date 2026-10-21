import { estimateOneRepMax } from '@athletic/core';
import { describe, expect, it } from 'vitest';
import {
  BodyweightRequiredError,
  ExerciseNotAllowedError,
  NotCurrentSessionError,
  UnknownSessionExerciseError,
} from './errors.js';
import { planFor, userProgram, WAVE_REVIEW } from './fixtures.test-helpers.js';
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

  it('a first session of a main lift defines the 1RM from the performed sets', () => {
    const legs = planFor(userProgram({ nextSessionPosition: 1 }), {}, BODYWEIGHT);
    expect(legs.slot('b1')!.needsOneRepMax).toBe(true);
    const log = WorkoutLog.record(userProgram({ nextSessionPosition: 1 }), legs, {
      clientId: 'client-3',
      sessionId: legs.sessionId,
      readiness: 'green',
      performedOn: '2026-10-21',
      exercises: [
        { sessionExerciseId: 'b1', exerciseId: 'leg-press', sets: [{ load: 100, reps: 5 }] },
      ],
    });
    const expected = OneRepMax.round(estimateOneRepMax(100, 5));
    expect(log.results).toEqual([
      {
        exerciseId: 'leg-press',
        outcome: 'firstSession',
        missedReps: 0,
        oneRepMaxBefore: null,
        oneRepMaxAfter: expected,
      },
    ]);
    expect(log.oneRepMaxUpdates.get('leg-press')).toBe(expected);
    expect(log.sets[0]).toMatchObject({ load: 100, totalLoad: 100, plannedLoad: null });
  });

  it('an accessory (paused dips) never sets the 1RM, even on a first session', () => {
    expect(plan.slot('a2')!.needsOneRepMax).toBe(true);
    const log = record(plan, [
      { sessionExerciseId: 'a2', exerciseId: 'dip', sets: [{ load: 40, reps: 5 }] },
    ]);
    expect(log.results[0]).toMatchObject({
      outcome: 'firstSession',
      oneRepMaxBefore: null,
      oneRepMaxAfter: null,
    });
    expect(log.oneRepMaxUpdates.size).toBe(0);
    expect(log.sets[0]).toMatchObject({ load: 40, totalLoad: BODYWEIGHT + 40, plannedLoad: null });
  });

  it('a miss on the paused accessory does not lower the dip 1RM', () => {
    const withDip = planFor(userProgram(), { 'pull-up': 120, dip: 140 }, BODYWEIGHT);
    const log = record(withDip, [asPlanned(withDip, 'a2', 1)]);
    expect(log.results[0]).toMatchObject({
      outcome: 'miss',
      oneRepMaxBefore: 140,
      oneRepMaxAfter: 140,
    });
    expect(log.oneRepMaxUpdates.size).toBe(0);
  });

  describe.each([
    ['waveReview', WAVE_REVIEW],
    ['none', { type: 'none' } as const],
  ])('inside a block with %s', (_, method) => {
    const inBlock = planFor(userProgram(), { 'pull-up': 120 }, BODYWEIGHT, method);

    it('everything done keeps the 1RM', () => {
      const log = record(inBlock, [asPlanned(inBlock, 'a1', 5)]);
      expect(log.results[0]).toMatchObject({ outcome: 'complete', oneRepMaxAfter: 120 });
      expect(log.oneRepMaxUpdates.size).toBe(0);
      expect(log.sets.map((s) => s.plannedLoad)).toEqual([
        inBlock.slot('a1')!.prescribedLoad,
        inBlock.slot('a1')!.prescribedLoad,
        inBlock.slot('a1')!.prescribedLoad,
      ]);
    });

    it('a big miss keeps the 1RM; the outcome and the missed reps are still recorded', () => {
      const log = record(inBlock, [asPlanned(inBlock, 'a1', 1)]);
      expect(log.results[0]).toMatchObject({
        outcome: 'miss',
        missedReps: 12,
        oneRepMaxAfter: 120,
      });
      expect(log.oneRepMaxUpdates.size).toBe(0);
    });

    it('missing up to 2 reps keeps the 1RM', () => {
      const entry = asPlanned(inBlock, 'a1', 5);
      entry.sets[0].reps = 3;
      const [result] = record(inBlock, [entry]).results;
      expect(result).toMatchObject({ outcome: 'nearMiss', missedReps: 2, oneRepMaxAfter: 120 });
    });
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

describe('OneRepMax.afterSession', () => {
  const planned = { sets: 3, repsMin: 5, needsOneRepMax: false };
  const sets = [{ load: 100, reps: 5 }];
  const base = {
    planned,
    role: 'main' as const,
    modified: false,
    method: WAVE_REVIEW,
    swapped: false,
  };

  it('a main slot with modifiers (a pause) says nothing about the 1RM, even the first time', () => {
    const change = OneRepMax.afterSession({
      ...base,
      modified: true,
      current: null,
      planned: { ...planned, needsOneRepMax: true },
      performed: sets,
    });
    expect(change).toMatchObject({ outcome: 'firstSession', after: null, changed: false });
  });

  it('an accessory keeps an existing 1RM whatever the sets show', () => {
    const change = OneRepMax.afterSession({
      ...base,
      role: 'accessory',
      current: 90,
      swapped: true,
      performed: sets,
    });
    expect(change).toMatchObject({ after: 90, changed: false });
  });
});
