import { estimateOneRepMax } from '@athletic/core';
import { describe, expect, it } from 'vitest';
import {
  BodyweightRequiredError,
  EmptyWorkoutError,
  SessionNotAvailableError,
  UnknownExerciseError,
  UnknownSessionExerciseError,
} from './errors.js';
import { CATALOG, exercise, planFor, userProgram, WAVE_REVIEW } from './fixtures.test-helpers.js';
import { OneRepMax } from './one-rep-max.js';
import type { SessionPlan } from './session-plan.js';
import { WorkoutLog, type LoggedExercise } from './workout-log.js';

const BODYWEIGHT = 80;

const plan = () => planFor(userProgram(), { 'pull-up': 120 }, BODYWEIGHT);

const record = (plan: SessionPlan, exercises: LoggedExercise[], sessionId = plan.sessionId) =>
  WorkoutLog.record(
    userProgram(),
    plan,
    {
      clientId: 'client-1',
      sessionId,
      readiness: 'green',
      performedOn: '2026-10-21',
      exercises,
    },
    CATALOG,
  );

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
    expect(() => record(plan, [], 'session-b')).toThrow(SessionNotAvailableError);
  });

  it('rejects a slot that is not in the session', () => {
    const entry = { sessionExerciseId: 'b1', exerciseId: 'leg-press', sets: [] };
    expect(() => record(plan, [entry])).toThrow(UnknownSessionExerciseError);
  });

  it('takes any exercise of the catalogue in a slot, refuses an unknown one', () => {
    const swapped = {
      sessionExerciseId: 'a1',
      exerciseId: 'leg-press',
      sets: [{ load: 100, reps: 5 }],
    };
    expect(() => record(plan, [swapped])).not.toThrow();
    const unknown = {
      sessionExerciseId: 'a1',
      exerciseId: 'nope',
      sets: [{ load: 100, reps: 5 }],
    };
    expect(() => record(plan, [unknown])).toThrow(UnknownExerciseError);
  });

  it('needs body weight for weighted pull-ups', () => {
    const noBodyweight = planFor(userProgram(), { 'pull-up': 120 }, null);
    const entry = { sessionExerciseId: 'a1', exerciseId: 'pull-up', sets: [{ load: 10, reps: 5 }] };
    expect(() => record(noBodyweight, [entry])).toThrow(BodyweightRequiredError);
  });

  it('a first session of a main lift defines the 1RM from the performed sets', () => {
    const legs = planFor(userProgram(), {}, BODYWEIGHT, undefined, 'session-b');
    expect(legs.slot('b1')!.needsOneRepMax).toBe(true);
    const log = WorkoutLog.record(
      userProgram(),
      legs,
      {
        clientId: 'client-3',
        sessionId: legs.sessionId,
        readiness: 'green',
        performedOn: '2026-10-21',
        exercises: [
          { sessionExerciseId: 'b1', exerciseId: 'leg-press', sets: [{ load: 100, reps: 5 }] },
        ],
      },
      CATALOG,
    );
    const expected = OneRepMax.round(estimateOneRepMax(100, 5));
    expect(log.results).toEqual([
      {
        exerciseId: 'leg-press',
        position: 0,
        outcome: 'firstSession',
        missedReps: 0,
        oneRepMaxBefore: null,
        oneRepMaxAfter: expected,
        // A 1RM slot: no weight of its own (task 032).
        nextLoad: null,
        suggestion: null,
        // No history before it: not a record (task 048).
        isPr: false,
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
    const b = userProgram();
    // The weight was picked by eye, so the squat 1RM (150) only goes up, never down.
    const swapTo = (plan: SessionPlan, load: number) =>
      WorkoutLog.record(
        b,
        plan,
        {
          clientId: 'client-2',
          sessionId: plan.sessionId,
          readiness: 'orange',
          performedOn: '2026-10-21',
          exercises: [{ sessionExerciseId: 'b1', exerciseId: 'squat', sets: [{ load, reps: 5 }] }],
        },
        CATALOG,
      );

    describe.each([
      ['the planned exercise had a 1RM', { 'leg-press': 200, squat: 150 }],
      ['the planned exercise had none', { squat: 150 }],
    ])('when %s', (_, oneRepMaxes) => {
      it('keeps it when the sets show less', () => {
        const log = swapTo(planFor(b, oneRepMaxes, BODYWEIGHT, undefined, 'session-b'), 100);
        expect(log.results[0]).toMatchObject({
          outcome: 'firstSession',
          oneRepMaxBefore: 150,
          oneRepMaxAfter: 150,
        });
        expect(log.oneRepMaxUpdates.size).toBe(0);
      });

      it('raises it when the sets show more', () => {
        const log = swapTo(planFor(b, oneRepMaxes, BODYWEIGHT, undefined, 'session-b'), 150);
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

describe('WorkoutLog.record: the notebook (task 016)', () => {
  const plan = planFor(userProgram(), { 'pull-up': 120 }, BODYWEIGHT);
  const pullUps = (sets: number, reps = 5) => ({
    ...asPlanned(plan, 'a1', reps),
    sets: Array.from({ length: sets }, () => ({ load: plan.slot('a1')!.prescribedLoad!, reps })),
  });

  it('a 4th set over the plan of 3 is kept, the outcome is the plan’s', () => {
    const log = record(plan, [pullUps(4)]);
    expect(log.sets).toHaveLength(4);
    expect(log.sets.map((s) => s.setIndex)).toEqual([0, 1, 2, 3]);
    expect(log.results[0]).toMatchObject({ outcome: 'complete', missedReps: 0 });
  });

  it('an added exercise: its sets with no slot, no result, never a 1RM — even without one', () => {
    const log = record(plan, [
      pullUps(3),
      {
        exerciseId: 'push-up',
        sets: [
          { load: 0, reps: 20 },
          { load: 0, reps: 18 },
        ],
      },
    ]);
    expect(log.results.map((r) => r.exerciseId)).toEqual(['pull-up']);
    expect(log.sets.filter((s) => s.exerciseId === 'push-up')).toEqual([
      expect.objectContaining({
        sessionExerciseId: null,
        position: 1,
        setIndex: 0,
        plannedLoad: null,
      }),
      expect.objectContaining({ sessionExerciseId: null, position: 1, setIndex: 1, reps: 18 }),
    ]);
    expect(log.oneRepMaxUpdates.has('push-up')).toBe(false);
  });

  it('keeps the order done and the slot of each set; a slot left out is not there', () => {
    const log = record(plan, [
      { exerciseId: 'push-up', sets: [{ load: 0, reps: 10 }] },
      pullUps(3),
    ]);
    expect(log.sets.map((s) => [s.exerciseId, s.position, s.sessionExerciseId])).toEqual([
      ['push-up', 0, null],
      ['pull-up', 1, 'a1'],
      ['pull-up', 1, 'a1'],
      ['pull-up', 1, 'a1'],
    ]);
    expect(log.results).toEqual([expect.objectContaining({ exerciseId: 'pull-up', position: 1 })]);
    // The paused dips (a2) were left out: nothing recorded for them.
    expect(log.sets.some((s) => s.exerciseId === 'dip')).toBe(false);
  });

  it('keeps rest of 15 s to 15 min only', () => {
    const entry = pullUps(3);
    entry.sets = entry.sets.map((s, i) => ({ ...s, restSeconds: [10, 120, 901][i] }));
    expect(record(plan, [entry]).sets.map((s) => s.restSeconds)).toEqual([null, 120, null]);
  });
});

describe('WorkoutLog.recordFree', () => {
  it('sets only: no programme, no result, no 1RM even for a lift without one (F1)', () => {
    const log = WorkoutLog.recordFree(
      {
        clientId: 'free-1',
        performedOn: '2026-10-21',
        exercises: [{ exerciseId: 'pull-up', sets: [{ load: 20, reps: 5, restSeconds: 90 }] }],
      },
      CATALOG,
      BODYWEIGHT,
    );
    expect(log).toMatchObject({
      kind: 'free',
      userProgramId: null,
      sessionId: null,
      block: null,
      week: null,
      readiness: 'green',
    });
    expect(log.results).toEqual([]);
    expect(log.oneRepMaxUpdates.size).toBe(0);
    expect(log.sets[0]).toMatchObject({
      totalLoad: BODYWEIGHT + 20,
      restSeconds: 90,
      sessionExerciseId: null,
    });
  });

  it('still needs body weight for weighted pull-ups', () => {
    const input = {
      clientId: 'free-2',
      performedOn: '2026-10-21',
      exercises: [{ exerciseId: 'pull-up', sets: [{ load: 20, reps: 5 }] }],
    };
    expect(() => WorkoutLog.recordFree(input, CATALOG, null)).toThrow(BodyweightRequiredError);
  });
});

describe('a weight not typed and an empty workout (task 061)', () => {
  // The leg press on a machine: it needs a weight; the catalogue here has none on it otherwise.
  const MACHINE = exercise('leg-press', { equipment: ['machine'] });
  const catalog = new Map([...CATALOG, [MACHINE.id, MACHINE]]);
  const legs = (sets: { load: number; reps: number }[], current: Record<string, number> = {}) =>
    WorkoutLog.record(
      userProgram(),
      planFor(userProgram(), current, BODYWEIGHT, undefined, 'session-b'),
      {
        clientId: 'client-061',
        sessionId: 'session-b',
        readiness: 'green',
        performedOn: '2026-10-21',
        exercises: [{ sessionExerciseId: 'b1', exerciseId: 'leg-press', sets }],
      },
      catalog,
    );

  it('0 kg on a machine is kept but sets no 1RM, even the first one', () => {
    const log = legs([
      { load: 0, reps: 10 },
      { load: 0, reps: 10 },
    ]);
    expect(log.sets).toHaveLength(2);
    expect(log.oneRepMaxUpdates.size).toBe(0);
    expect(log.results[0]).toMatchObject({
      outcome: 'firstSession',
      oneRepMaxBefore: null,
      oneRepMaxAfter: null,
    });
    expect(log.records).toEqual([]);
  });

  it('0 kg does not change a 1RM the lift already has', () => {
    const log = legs([{ load: 0, reps: 10 }], { 'leg-press': 150 });
    expect(log.oneRepMaxUpdates.size).toBe(0);
    expect(log.results[0]).toMatchObject({ oneRepMaxBefore: 150, oneRepMaxAfter: 150 });
  });

  it('the sets with a weight still count when only some are 0', () => {
    const log = legs([
      { load: 0, reps: 10 },
      { load: 100, reps: 5 },
    ]);
    expect(log.oneRepMaxUpdates.get('leg-press')).toBe(OneRepMax.round(estimateOneRepMax(100, 5)));
  });

  it('a body-weight lift at 0 is a choice: it counts as before', () => {
    const log = record(plan(), [
      {
        sessionExerciseId: 'a1',
        exerciseId: 'pull-up',
        sets: [{ load: 0, reps: 8 }],
      },
    ]);
    expect(log.results[0].oneRepMaxAfter).not.toBeNull();
  });

  it('a workout with no working set of a rep is refused', () => {
    expect(() => legs([{ load: 100, reps: 0 }])).toThrow(EmptyWorkoutError);
    expect(() => legs([])).toThrow(EmptyWorkoutError);
    const warmupOnly = [{ load: 40, reps: 5, kind: 'warmup' as const }];
    expect(() =>
      record(plan(), [{ sessionExerciseId: 'a1', exerciseId: 'pull-up', sets: warmupOnly }]),
    ).toThrow(EmptyWorkoutError);
  });

  it('a free workout of zero reps is refused too', () => {
    expect(() =>
      WorkoutLog.recordFree(
        {
          clientId: 'free-1',
          performedOn: '2026-10-21',
          exercises: [{ exerciseId: 'squat', sets: [{ load: 60, reps: 0 }] }],
        },
        CATALOG,
        BODYWEIGHT,
      ),
    ).toThrow(EmptyWorkoutError);
  });
});
