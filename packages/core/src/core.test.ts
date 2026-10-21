import { describe, expect, it } from 'vitest';
import {
  bestOneRepMax,
  dailyTargets,
  estimateOneRepMax,
  evaluateSession,
  nextOneRepMax,
  percentOfOneRepMax,
  planExercise,
  workingLoad,
  type BlockStepRule,
  type RepWaveRule,
} from './index';

const press = { bodyweightLoaded: false };
const pullUp = { bodyweightLoaded: true, repTolerance: 0.9 };

describe('1RM formulas', () => {
  it('1 rep is the 1RM itself', () => {
    expect(estimateOneRepMax(140, 1)).toBe(140);
    expect(percentOfOneRepMax(1)).toBe(1);
  });

  it('averages Epley, Brzycki and Lombardi', () => {
    // 100 kg × 10: Epley 133.3, Brzycki 133.3, Lombardi 125.9
    expect(estimateOneRepMax(100, 10)).toBeCloseTo(130.85, 1);
    expect(percentOfOneRepMax(10)).toBeCloseTo(0.764, 3);
  });

  it('plan → re-estimate is consistent', () => {
    for (const reps of [2, 5, 8, 12]) {
      const load = 150 * percentOfOneRepMax(reps);
      expect(estimateOneRepMax(load, reps)).toBeCloseTo(150, 6);
    }
  });

  it('ignores unusable sets when picking the best', () => {
    expect(
      bestOneRepMax([
        { load: 100, reps: 0 },
        { load: 100, reps: 5 },
      ]),
    ).toBeCloseTo(estimateOneRepMax(100, 5));
  });

  it('rejects absurd rep counts', () => {
    expect(() => percentOfOneRepMax(0)).toThrow();
    expect(() => percentOfOneRepMax(25)).toThrow();
  });
});

describe('working load', () => {
  it('adds reserve reps for multi-set work', () => {
    const one = workingLoad({ oneRepMax: 100, reps: 10, sets: 1, exercise: press });
    const five = workingLoad({ oneRepMax: 100, reps: 10, sets: 5, exercise: press });
    expect(five.percent).toBeCloseTo(percentOfOneRepMax(12), 6);
    expect(five.totalLoad).toBeLessThan(one.totalLoad);
  });

  it('rounds to plates', () => {
    const w = workingLoad({ oneRepMax: 101, reps: 5, sets: 3, exercise: press });
    expect(w.totalLoad % 1.25).toBeCloseTo(0, 6);
  });

  it('prescribes only added weight for weighted pull-ups', () => {
    // 1RM 130 total (80 body + 50 added), 3×4 → table at 5 reps
    const w = workingLoad({ oneRepMax: 130, reps: 4, sets: 3, exercise: pullUp, bodyweight: 80 });
    expect(w.totalLoad).toBe(80 + w.prescribedLoad);
    expect(w.prescribedLoad).toBeGreaterThan(20);
    expect(w.belowBodyweight).toBe(false);
  });

  it('repTolerance lowers high-rep prescriptions only', () => {
    const lowReps = workingLoad({
      oneRepMax: 130,
      reps: 3,
      sets: 3,
      exercise: pullUp,
      bodyweight: 80,
    });
    const lowRepsNoTol = workingLoad({
      oneRepMax: 130,
      reps: 3,
      sets: 3,
      exercise: { bodyweightLoaded: true },
      bodyweight: 80,
    });
    expect(lowReps.percent).toBe(lowRepsNoTol.percent);

    const high = workingLoad({
      oneRepMax: 130,
      reps: 10,
      sets: 5,
      exercise: pullUp,
      bodyweight: 80,
    });
    expect(high.percent).toBeCloseTo(percentOfOneRepMax(12) * 0.9, 6);
  });

  it('flags targets below body weight', () => {
    const w = workingLoad({ oneRepMax: 100, reps: 10, sets: 5, exercise: pullUp, bodyweight: 80 });
    expect(w.belowBodyweight).toBe(true);
    expect(w.prescribedLoad).toBe(0);
  });

  it('requires body weight for body-weight lifts', () => {
    expect(() => workingLoad({ oneRepMax: 100, reps: 5, sets: 3, exercise: pullUp })).toThrow();
  });
});

describe('streetlifting rules', () => {
  const strength: RepWaveRule = {
    type: 'repWave',
    sets: 3,
    weeks: [{ reps: [6, 8] }, { reps: [4, 5] }, { reps: [2, 3] }, { deload: true, percent: 0.6 }],
  };
  const volume: BlockStepRule = {
    type: 'blockStep',
    sets: 5,
    repsByBlock: [10, 9, 8],
    intensity: 0.89,
  };

  it('strength wave reads 8 / 6 / 4 reps from the table (+1 reserve for 3 sets)', () => {
    const ctx = { oneRepMax: 100, exercise: press };
    const p = [0, 1, 2].map((week) => planExercise(strength, { block: 0, week }, ctx).load.percent);
    expect(p[0]).toBeCloseTo(percentOfOneRepMax(8), 6);
    expect(p[1]).toBeCloseTo(percentOfOneRepMax(6), 6);
    expect(p[2]).toBeCloseTo(percentOfOneRepMax(4), 6);
  });

  it('week 4 is a 60 % deload with the first week reps', () => {
    const d = planExercise(strength, { block: 0, week: 3 }, { oneRepMax: 100, exercise: press });
    expect(d.deload).toBe(true);
    expect(d.load.percent).toBe(0.6);
    expect([d.repsMin, d.repsMax]).toEqual([6, 8]);
  });

  it('volume block starts at ~65 % for 5×10, reps drop block to block', () => {
    const ctx = { oneRepMax: 100, exercise: press };
    const b = [0, 1, 2].map((block) => planExercise(volume, { block, week: 0 }, ctx));
    expect(b[0]!.load.percent).toBeCloseTo(0.65, 2);
    expect(b.map((x) => x.repsMin)).toEqual([10, 9, 8]);
    expect(b[1]!.load.percent).toBeGreaterThan(b[0]!.load.percent);
  });
});

describe('after the session', () => {
  const planned = { sets: 5, repsMin: 10 };

  it('classifies outcomes', () => {
    expect(evaluateSession(planned, [10, 10, 10, 10, 10]).outcome).toBe('complete');
    expect(evaluateSession(planned, [10, 10, 10, 9, 9]).outcome).toBe('nearMiss');
    expect(evaluateSession(planned, [10, 10, 9, 8, 7]).outcome).toBe('miss');
    expect(evaluateSession(planned, [10, 10, 10]).missedReps).toBe(20);
  });

  /* eslint-disable @typescript-eslint/no-deprecated -- the old per-session rule stays tested until 009 removes it */
  it('moves the 1RM in the right direction', () => {
    const sets = [{ load: 65, reps: 10 }];
    expect(nextOneRepMax(100, { outcome: 'complete', missedReps: 0 }, sets)).toBeCloseTo(102);
    expect(nextOneRepMax(100, { outcome: 'nearMiss', missedReps: 2 }, sets)).toBe(100);
    const failed = [{ load: 75, reps: 6 }];
    expect(nextOneRepMax(100, { outcome: 'miss', missedReps: 6 }, failed)).toBeCloseTo(
      estimateOneRepMax(75, 6),
    );
    expect(nextOneRepMax(100, { outcome: 'miss', missedReps: 6 }, failed, { deload: true })).toBe(
      100,
    );
  });
  /* eslint-enable @typescript-eslint/no-deprecated */
});

describe('nutrition', () => {
  it('computes Mifflin–St Jeor targets with phase modifier', () => {
    const profile = {
      sex: 'male' as const,
      weightKg: 80,
      heightCm: 180,
      ageYears: 30,
      activity: 'moderate' as const,
    };
    const maintain = dailyTargets(profile, 'maintain');
    // BMR = 800 + 1125 − 150 + 5 = 1780; × 1.55 = 2759
    expect(maintain.kcal).toBe(2759);
    expect(maintain.proteinG).toBe(160);
    expect(maintain.fatG).toBe(72);
    expect(dailyTargets(profile, 'bulk').kcal).toBe(Math.round(2759 * 1.1));
    expect(dailyTargets(profile, 'cut').kcal).toBeLessThan(maintain.kcal);
  });
});
