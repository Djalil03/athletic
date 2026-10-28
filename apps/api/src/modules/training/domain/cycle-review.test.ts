import { describe, expect, it } from 'vitest';
import {
  blockSessions,
  checkDecisions,
  oneRepMaxAfterDecision,
  reviewOptions,
  reviewedSlots,
  type CycleReview,
} from './cycle-review.js';
import { TEMPLATE, userProgram, WAVE_REVIEW } from './fixtures.test-helpers.js';

const wave = { type: 'waveReview' as const, increments: [2.5, 5] };

describe('reviewOptions', () => {
  it('the increments and keep, ascending', () => {
    expect(reviewOptions(wave, 5, true, null)).toEqual([0, 2.5, 5]);
  });

  it('back to the last weight only when keeping after an increment', () => {
    expect(reviewOptions(wave, 0, true, 5)).toEqual([-5, 0, 2.5, 5]);
    expect(reviewOptions(wave, 0, true, 0)).toEqual([0, 2.5, 5]);
    expect(reviewOptions(wave, 2.5, true, 5)).toEqual([0, 2.5, 5]);
  });

  it('only keep without a 1RM', () => {
    expect(reviewOptions(wave, 0, false, 5)).toEqual([0]);
  });
});

describe('reviewedSlots', () => {
  it('main slots without modifiers, one per exercise (paused accessories left out)', () => {
    expect(reviewedSlots(TEMPLATE, userProgram()).map((s) => s.exerciseId)).toEqual([
      'pull-up',
      'leg-press',
    ]);
  });

  it('the exercise of their version for a slot', () => {
    const chose = userProgram({ overrides: { slots: { b1: { exerciseId: 'squat' } }, added: [] } });
    expect(reviewedSlots(TEMPLATE, chose).map((s) => s.exerciseId)).toContain('squat');
  });
});

describe('blockSessions', () => {
  const [pull] = reviewedSlots(TEMPLATE, userProgram());

  it('a week per entry; the slot sets of that session in that week, swaps included', () => {
    const sessions = blockSessions(pull, { block: 0, weeksPerBlock: 2 }, [
      {
        sessionId: 'session-a',
        week: 1,
        readiness: 'orange',
        plannedSlots: null,
        sets: [
          { exerciseId: 'pull-up', sessionExerciseId: 'a1', load: 20, reps: 5, plannedLoad: 20 },
          { exerciseId: 'dip', sessionExerciseId: 'a2', load: 30, reps: 5, plannedLoad: null },
        ],
      },
      { sessionId: 'session-b', week: 0, readiness: 'green', plannedSlots: null, sets: [] },
    ]);
    expect(sessions).toHaveLength(2);
    expect(sessions[0].logged).toBeNull(); // week 0 A was not logged
    expect(sessions[1]).toMatchObject({
      planned: { sets: 3, repsMin: 5, load: 20 },
      logged: { readiness: 'orange', sets: [{ load: 20, reps: 5 }] },
    });
  });

  it('the planned sets of a week are those of that day’s plan, not of the version now (046)', () => {
    const done = (week: number, sets: number) => ({
      sessionId: 'session-a',
      week,
      readiness: 'green' as const,
      // Remembered «4 sets» in week 1: week 0 was planned with 3.
      plannedSlots: [
        { id: pull.slot.id, source: 'template' as const, exerciseId: 'pull-up', sets },
      ],
      sets: Array.from({ length: sets }, () => ({
        exerciseId: 'pull-up',
        sessionExerciseId: pull.slot.id,
        load: 20,
        reps: 5,
        plannedLoad: 20,
      })),
    });
    const sessions = blockSessions(pull, { block: 0, weeksPerBlock: 2 }, [done(0, 3), done(1, 4)]);
    expect(sessions.map((w) => w.planned.sets)).toEqual([3, 4]);
  });
});

describe('checkDecisions', () => {
  const review = (exerciseId: string, options = [0, 2.5, 5]) =>
    ({ exerciseId, options }) as unknown as CycleReview;
  const pending = [review('pull-up'), review('dip')];

  it('every lift once, among its options', () => {
    const chosen = checkDecisions(pending, [
      { exerciseId: 'pull-up', increment: 5 },
      { exerciseId: 'dip', increment: 0 },
    ]);
    expect([...chosen]).toEqual([
      ['pull-up', 5],
      ['dip', 0],
    ]);
  });

  it('refuses a missing, unknown or repeated lift and an option not offered', () => {
    expect(() => checkDecisions(pending, [{ exerciseId: 'pull-up', increment: 5 }])).toThrow(
      'decisions_incomplete',
    );
    expect(() =>
      checkDecisions(pending, [
        { exerciseId: 'pull-up', increment: 5 },
        { exerciseId: 'pull-up', increment: 0 },
      ]),
    ).toThrow('unknown_review_exercise');
    expect(() => checkDecisions(pending, [{ exerciseId: 'squat', increment: 0 }])).toThrow(
      'unknown_review_exercise',
    );
    expect(() => checkDecisions(pending, [{ exerciseId: 'dip', increment: 3 }])).toThrow(
      'increment_not_allowed',
    );
  });
});

describe('oneRepMaxAfterDecision', () => {
  const base = {
    rule: { type: 'straight' as const, sets: 3, reps: 5 },
    oneRepMax: 100,
    exercise: { bodyweightLoaded: false },
    bodyweight: null,
    previousOneRepMax: 95,
  };

  it('keep changes nothing; going back restores the 1RM before the last increment', () => {
    expect(oneRepMaxAfterDecision({ ...base, increment: 0 })).toBe(100);
    expect(oneRepMaxAfterDecision({ ...base, increment: -5 })).toBe(95);
  });

  it('an increment raises the 1RM; without a 1RM there is nothing to raise', () => {
    expect(oneRepMaxAfterDecision({ ...base, increment: 5 })!).toBeGreaterThan(100);
    expect(oneRepMaxAfterDecision({ ...base, oneRepMax: null, increment: 5 })).toBeNull();
  });

  it('the method of the fixtures is the wave review', () => {
    expect(TEMPLATE.progression.strength).toEqual(WAVE_REVIEW);
  });
});
