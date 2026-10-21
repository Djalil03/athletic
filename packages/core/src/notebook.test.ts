import { describe, expect, it } from 'vitest';
import { lastTime, restToStore, setsVerdict } from './index';

describe('restToStore', () => {
  it('keeps 15 s to 15 min, drops the rest', () => {
    expect(restToStore(14)).toBeNull();
    expect(restToStore(15)).toBe(15);
    expect(restToStore(120)).toBe(120);
    expect(restToStore(900)).toBe(900);
    expect(restToStore(901)).toBeNull();
  });

  it('whole seconds; nothing for no time', () => {
    expect(restToStore(130.4)).toBe(130);
    expect(restToStore(null)).toBeNull();
    expect(restToStore(undefined)).toBeNull();
    expect(restToStore(Number.NaN)).toBeNull();
  });
});

describe('lastTime', () => {
  const last = [
    { load: 22.5, reps: 7 },
    { load: 22.5, reps: 6 },
    { load: 20, reps: 6 },
  ];

  it('the set with the same number', () => {
    expect(lastTime(last, 0)).toEqual({ load: 22.5, reps: 7 });
    expect(lastTime(last, 2)).toEqual({ load: 20, reps: 6 });
  });

  it('more sets than last time: the last one', () => {
    expect(lastTime(last, 3)).toEqual({ load: 20, reps: 6 });
  });

  it('never done: nothing', () => {
    expect(lastTime([], 0)).toBeNull();
  });
});

describe('setsVerdict', () => {
  const plan = { sets: 3, repsMin: 6, repsMax: 8 };
  const done = (...reps: number[]) => reps.map((r) => ({ reps: r, done: true }));

  it('nothing ticked yet: no line', () => {
    expect(setsVerdict(plan, [{ reps: 6, done: false }])).toBeNull();
  });

  it('within the range: to plan', () => {
    expect(setsVerdict(plan, done(6, 8, 7))).toEqual({ kind: 'plan' });
  });

  it('under the lower bound: short by the reps missing', () => {
    expect(setsVerdict(plan, done(6, 5, 3))).toEqual({ kind: 'short', reps: 4 });
  });

  it('over the upper bound or an extra set: over plan', () => {
    expect(setsVerdict(plan, done(9, 8, 8))).toEqual({ kind: 'over', reps: 1 });
    expect(setsVerdict(plan, done(6, 6, 6, 5))).toEqual({ kind: 'over', reps: 5 });
  });

  it('a set not ticked does not count', () => {
    expect(setsVerdict(plan, [...done(6, 6), { reps: 0, done: false }])).toEqual({ kind: 'plan' });
  });
});
