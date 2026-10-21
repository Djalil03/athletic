import { describe, expect, it } from 'vitest';
import { lastTime, restToStore } from './index';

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
