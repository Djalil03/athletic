import { describe, expect, it } from 'vitest';
import {
  autoWarmup,
  estimateDuration,
  isPersonalRecord,
  restTarget,
  warmupSets,
  workoutTonnage,
} from './workout-v2';

const barbell = { equipment: ['barbell', 'rack'] as const, bodyweightLoaded: false };
const pairs = (sets: { load: number; reps: number }[]) => sets.map((s) => [s.load, s.reps]);

describe('warm-up (task 047, W6)', () => {
  it('a squat at 50: 20 × 10, 30 × 5, 40 × 3; a bench at 42,5: 20 × 10, 25 × 5, 32,5 × 3', () => {
    expect(pairs(warmupSets({ ...barbell, load: 50, step: 2.5 }))).toEqual([
      [20, 10],
      [30, 5],
      [40, 3],
    ]);
    expect(pairs(warmupSets({ ...barbell, load: 42.5, step: 2.5 }))).toEqual([
      [20, 10],
      [25, 5],
      [32.5, 3],
    ]);
    expect(warmupSets({ ...barbell, load: 50, step: 2.5 }).map((s) => s.percent)).toEqual([
      40, 60, 80,
    ]);
  });

  it('pull-ups +20: 0 × 5, 10 × 3, 15 × 2; a machine at 60: 40 / 60 / 80 %', () => {
    expect(
      pairs(
        warmupSets({ equipment: ['pull-up-bar'], bodyweightLoaded: true, load: 20, step: 2.5 }),
      ),
    ).toEqual([
      [0, 5],
      [10, 3],
      [15, 2],
    ]);
    expect(
      pairs(warmupSets({ equipment: ['machine'], bodyweightLoaded: false, load: 60, step: 5 })),
    ).toEqual([
      [20, 10],
      [35, 5],
      [45, 3],
    ]);
  });

  it('steps equal to the one before or to the work are left out', () => {
    // 25 kg: the bar, then 60 % = 15 → the bar again, 80 % = 20 → the bar again.
    expect(pairs(warmupSets({ ...barbell, load: 25, step: 2.5 }))).toEqual([[20, 10]]);
    // The bar itself as the working weight: no warm-up.
    expect(warmupSets({ ...barbell, load: 20, step: 2.5 })).toEqual([]);
  });

  it('by itself only for the first compound lift on iron, from 40 kg', () => {
    const squat = { ...barbell, mechanic: 'compound' as const };
    expect(autoWarmup(squat, 50, 0)).toBe(true);
    expect(autoWarmup(squat, 50, 1)).toBe(false);
    expect(autoWarmup(squat, 37.5, 0)).toBe(false);
    expect(autoWarmup({ ...squat, mechanic: 'isolation' }, 50, 0)).toBe(false);
    expect(autoWarmup({ ...squat, equipment: ['dumbbells'] }, 50, 0)).toBe(false);
    expect(
      autoWarmup({ ...squat, equipment: ['pull-up-bar'], bodyweightLoaded: true }, 50, 0),
    ).toBe(false);
    expect(autoWarmup(squat, null, 0)).toBe(false);
  });
});

describe('rest target (W7, decision 4)', () => {
  it('5 reps — 3:00, a squat for 10 — 2:00, lateral raises — 1:15', () => {
    expect(restTarget({ mechanic: 'isolation' }, 5)).toBe(180);
    expect(restTarget({ mechanic: 'compound' }, 10)).toBe(120);
    expect(restTarget({ mechanic: 'isolation' }, 12)).toBe(75);
    expect(restTarget({ mechanic: null }, 12)).toBe(75);
  });
});

describe('personal record (W8)', () => {
  it('52,5 × 10 against a best of 70 — no; 60 × 12 — yes; the first time — no', () => {
    expect(isPersonalRecord({ load: 52.5, reps: 10 }, 70)).toBe(false);
    expect(isPersonalRecord({ load: 60, reps: 12 }, 70)).toBe(true);
    expect(isPersonalRecord({ load: 100, reps: 5 }, null)).toBe(false);
  });
});

describe('tonnage (H5, W9)', () => {
  it('pull-ups at 80 kg body weight +10 × 5 = 450; the warm-up is not counted', () => {
    expect(
      workoutTonnage(
        [
          { load: 0, reps: 5, kind: 'warmup', bodyweightLoaded: true },
          { load: 10, reps: 5, kind: 'working', bodyweightLoaded: true },
        ],
        80,
      ),
    ).toBe(450);
    expect(
      workoutTonnage(
        [
          { load: 20, reps: 10, kind: 'warmup', bodyweightLoaded: false },
          { load: 50, reps: 10, bodyweightLoaded: false },
          { load: 50, reps: 8, bodyweightLoaded: false },
        ],
        null,
      ),
    ).toBe(900);
  });
});

describe('duration (H2)', () => {
  it('sets × (40 s + rest), 5 minutes of warm-up, to 5 minutes', () => {
    // Squat 3 × 5: 3 × 220 s; bench 3 × 10: 3 × 160 s; curls 3 × 12: 3 × 115 s → 24,75 min.
    const plan = {
      exercises: [
        { sets: 3, reps: 5, mechanic: 'compound' as const },
        { sets: 3, reps: 10, mechanic: 'compound' as const },
        { sets: 3, reps: 12, mechanic: 'isolation' as const },
      ],
    };
    expect(estimateDuration(plan)).toBe(25);
    expect(estimateDuration({ ...plan, warmup: true })).toBe(30);
    expect(estimateDuration({ exercises: [] })).toBe(5);
  });
});
