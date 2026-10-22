import type { DoubleRule } from '@athletic/core';
import { describe, expect, it } from 'vitest';
import { SlotLoads, type SlotLoad } from './slot-load.js';

const rule: DoubleRule = { type: 'double', sets: 3, repsMin: 8, repsMax: 12 };
const bench = {
  id: 'bench',
  equipment: ['barbell'],
  movements: ['horizontal-push'],
  bodyweightLoaded: false,
};
const sets = (load: number, reps: number[]) => reps.map((r) => ({ load, reps: r }));
const after = (current: SlotLoad['previous'], done: { load: number; reps: number }[]) =>
  SlotLoads.afterSession({
    slotId: 's',
    rule,
    current,
    exercise: bench,
    sets: done,
    dumbbellStep: 2,
  });

describe('SlotLoads (task 032)', () => {
  it('the first session sets the start: the heaviest set that reached the range', () => {
    const change = after(null, [...sets(45, [6]), ...sets(40, [10, 9])]);
    expect(change).toMatchObject({
      before: null,
      after: { exerciseId: 'bench', load: 40, failuresInRow: 0, pendingRollback: null },
      nextLoad: 40,
      suggestion: 'start',
    });
    // Nothing reached it: the heaviest done; nothing done at all: no weight.
    expect(after(null, sets(50, [5, 4]))?.after.load).toBe(50);
    expect(after(null, [])).toBeNull();
  });

  it('later sessions go by the double rule from the slot’s weight', () => {
    const current = { exerciseId: 'bench', load: 40, failuresInRow: 0, pendingRollback: null };
    expect(after(current, sets(40, [12, 12, 12]))).toMatchObject({
      before: current,
      after: { load: 42.5 },
      suggestion: 'increase',
    });
    const twice = after({ ...current, failuresInRow: 1 }, sets(40, [9, 8, 7]));
    expect(twice).toMatchObject({
      after: { load: 40, failuresInRow: 2, pendingRollback: 35 },
      suggestion: 'rollback',
    });
  });

  it('a weight of another exercise is not carried over: picked again', () => {
    const other = { exerciseId: 'dips', load: 30, failuresInRow: 0, pendingRollback: null };
    expect(SlotLoads.usable(other, 'bench')).toBeNull();
    expect(after(other, sets(60, [12, 12, 12]))).toMatchObject({
      before: other,
      after: { exerciseId: 'bench', load: 60 },
      suggestion: 'start',
    });
  });

  it('a rollback answered: yes — the lower weight, no — the same; failures start again', () => {
    const load: SlotLoad = {
      slotId: 's',
      exerciseId: 'bench',
      load: 40,
      failuresInRow: 2,
      pendingRollback: 35,
      workoutId: 'w',
      previous: { exerciseId: 'bench', load: 40, failuresInRow: 1, pendingRollback: null },
      rule,
    };
    expect(SlotLoads.decideRollback(load, true)).toMatchObject({
      load: 35,
      failuresInRow: 0,
      pendingRollback: null,
      workoutId: null,
    });
    expect(SlotLoads.decideRollback(load, false)).toMatchObject({ load: 40, failuresInRow: 0 });
    expect(() => SlotLoads.decideRollback({ ...load, pendingRollback: null }, true)).toThrowError(
      'no_pending_rollback',
    );
  });
});
