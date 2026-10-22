import { describe, expect, it } from 'vitest';
import {
  cycleOutline,
  percentOfOneRepMax,
  programCycle,
  type BlockStepRule,
  type CycleSource,
  type RepWaveRule,
  type StraightRule,
} from './index';

// The streetlifting rules as seeded.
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

describe('cycleOutline', () => {
  it('strength: a week per entry, the wave repeats every block, the 4th week is a deload', () => {
    const outline = cycleOutline(strength, 4, 3);
    expect(outline).toHaveLength(12);
    const block = ['accumulation', 'intensification', 'realization', 'deload'];
    expect(outline.map((w) => w.phase)).toEqual([...block, ...block, ...block]);
  });

  it('strength: percent is the share of 1RM the week prescribes', () => {
    const [w1, w2, w3, deload] = cycleOutline(strength, 4, 1);
    expect(w1!.percent).toBeCloseTo(percentOfOneRepMax(8), 6);
    expect(w2!.percent).toBeCloseTo(percentOfOneRepMax(6), 6);
    expect(w3!.percent).toBeCloseTo(percentOfOneRepMax(4), 6);
    expect(deload!.percent).toBe(0.6);
  });

  it('volume: the phase changes by block (10s → 9s → 8s), the load grows block to block', () => {
    const outline = cycleOutline(volume, 4, 3);
    expect(outline).toHaveLength(12);
    expect(outline.map((w) => w.phase)).toEqual([
      ...Array<string>(4).fill('accumulation'),
      ...Array<string>(4).fill('intensification'),
      ...Array<string>(4).fill('realization'),
    ]);
    expect(outline[0]!.percent).toBeCloseTo(0.65, 2);
    expect(outline[4]!.percent).toBeGreaterThan(outline[0]!.percent);
    expect(outline[8]!.percent).toBeGreaterThan(outline[4]!.percent);
  });

  it('ignores repTolerance: the wave is the shape of the rule, not of one lift', () => {
    const straight: StraightRule = { type: 'straight', sets: 3, reps: 8 };
    const [week] = cycleOutline(straight, 1, 1);
    expect(week).toEqual({ phase: 'accumulation', percent: percentOfOneRepMax(9) });
  });
});

describe('programCycle', () => {
  const accessory: StraightRule = { type: 'straight', sets: 3, reps: 12 };
  const program: CycleSource = {
    weeksPerBlock: 4,
    blocks: 3,
    sessions: [
      {
        exercises: [
          {
            role: 'accessory',
            rules: { strength: accessory },
          },
          { role: 'main', rules: { strength, volume } },
        ],
      },
    ],
  };

  it('follows the first main exercise of the variant', () => {
    expect(programCycle(program, 'strength')).toEqual(cycleOutline(strength, 4, 3));
    expect(programCycle(program, 'volume')).toEqual(cycleOutline(volume, 4, 3));
  });

  it('is empty for a variant no slot has a rule for', () => {
    expect(programCycle(program, 'power')).toEqual([]);
    // An endless programme (task 037) has no wave.
    expect(programCycle({ ...program, blocks: null }, 'strength')).toEqual([]);
  });
});
