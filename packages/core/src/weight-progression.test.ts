import { describe, expect, it } from 'vitest';
import { planWeight, type DoubleRule, type LinearRule } from './progression';
import { validateProgression } from './progression-method';
import { validateRule } from './rule-validation';
import { floorToStep, loadStep, nextDoubleLoad, nextLinearLoad } from './weight-progression';

const double: DoubleRule = { type: 'double', sets: 3, repsMin: 8, repsMax: 12 };
const linear: LinearRule = { type: 'linear', sets: 5, reps: 5 };
const barbell = { equipment: ['barbell'], movements: [], bodyweightLoaded: false };

describe('double progression (task 031)', () => {
  const after = (reps: number[], failuresInRow = 0, load = 40) =>
    nextDoubleLoad({ rule: double, load, reps, failuresInRow, step: 2.5 });

  it('every planned set at the top: a step up', () => {
    expect(after([12, 12, 12])).toEqual({
      load: 42.5,
      failuresInRow: 0,
      suggestion: 'increase',
      rollbackLoad: null,
    });
  });

  it('short of the top but in the range: the same weight, failures start again', () => {
    expect(after([12, 11, 10], 1)).toEqual({
      load: 40,
      failuresInRow: 0,
      suggestion: 'hold',
      rollbackLoad: null,
    });
  });

  it('below the range twice in a row: offers −10 % to the step, the weight waits', () => {
    const first = after([9, 8, 7]);
    expect(first).toMatchObject({ load: 40, failuresInRow: 1, suggestion: 'hold' });
    expect(after([9, 8, 7], first.failuresInRow)).toEqual({
      load: 40,
      failuresInRow: 2,
      suggestion: 'rollback',
      rollbackLoad: 35,
    });
  });

  it('extra sets do not count; a missing planned set did not reach the top', () => {
    expect(after([12, 12, 12, 6]).suggestion).toBe('increase');
    expect(after([12, 12]).suggestion).toBe('hold');
    expect(after([12, 12]).failuresInRow).toBe(1);
  });
});

describe('linear progression (task 031)', () => {
  const after = (reps: number[], failuresInRow = 0, step = 2.5, load = 60) =>
    nextLinearLoad({ rule: linear, load, reps, failuresInRow, step });

  it('all sets done: a step up (squat +5)', () => {
    expect(after([5, 5, 5, 5, 5])).toMatchObject({ load: 62.5, suggestion: 'increase' });
    expect(after([5, 5, 5, 5, 5], 0, 5).load).toBe(65);
  });

  it('three failures in a row on one weight: −10 %', () => {
    expect(after([5, 5, 5, 4, 3], 0)).toMatchObject({
      load: 60,
      failuresInRow: 1,
      suggestion: 'hold',
    });
    expect(after([5, 5, 5, 4, 3], 1)).toMatchObject({ failuresInRow: 2, suggestion: 'hold' });
    expect(after([5, 5, 5, 4, 3], 2)).toEqual({
      load: 60,
      failuresInRow: 3,
      suggestion: 'rollback',
      rollbackLoad: 52.5,
    });
  });
});

describe('the weight step (task 031)', () => {
  it('barbell 2,5; legs on a barbell or a machine 5; dumbbells by the setting; pull-ups 2,5', () => {
    expect(loadStep(barbell)).toBe(2.5);
    expect(loadStep({ ...barbell, movements: ['squat'] })).toBe(5);
    // Imported exercises have no movements: the legs are in their muscles.
    expect(loadStep({ ...barbell, primaryMuscles: ['quads'] })).toBe(5);
    expect(
      loadStep({ equipment: ['machine'], movements: ['hinge'], bodyweightLoaded: false }),
    ).toBe(5);
    expect(loadStep({ equipment: ['cable'], movements: [], bodyweightLoaded: false })).toBe(2.5);
    const dumbbells = { equipment: ['dumbbells'], movements: [], bodyweightLoaded: false };
    expect(loadStep(dumbbells)).toBe(2);
    expect(loadStep(dumbbells, { dumbbellStep: 1 })).toBe(1);
    expect(loadStep({ equipment: ['kettlebell'], movements: [], bodyweightLoaded: false })).toBe(2);
    expect(
      loadStep({
        equipment: ['pull-up-bar', 'dip-belt'],
        movements: ['vertical-pull'],
        bodyweightLoaded: true,
      }),
    ).toBe(2.5);
  });

  it('rounds a rollback down to the step', () => {
    expect(floorToStep(36, 2.5)).toBe(35);
    expect(floorToStep(54, 2.5)).toBe(52.5);
    expect(floorToStep(17.2, 2)).toBe(16);
    expect(floorToStep(35, 2.5)).toBe(35);
  });
});

describe('the plan of a weight rule (task 031)', () => {
  it('no weight yet: pick one for the top of the range', () => {
    expect(planWeight(double, { slotLoad: null, exercise: { bodyweightLoaded: false } })).toEqual({
      sets: 3,
      repsMin: 8,
      repsMax: 12,
      deload: false,
      load: null,
      pickWeight: { targetReps: 12 },
    });
    expect(
      planWeight(linear, { slotLoad: null, exercise: { bodyweightLoaded: false } }).pickWeight,
    ).toEqual({ targetReps: 5 });
  });

  it('with a weight: the slot’s weight; body weight counts for pull-ups', () => {
    expect(
      planWeight(double, { slotLoad: 10, exercise: { bodyweightLoaded: true }, bodyweight: 80 }),
    ).toMatchObject({ load: { prescribedLoad: 10, totalLoad: 90 }, pickWeight: null });
  });
});

describe('validating double and linear (task 031)', () => {
  it('a range 1 ≤ min ≤ max ≤ 30, 1–10 sets', () => {
    expect(validateRule(double)).toEqual([]);
    expect(validateRule({ ...double, repsMin: 12, repsMax: 8 })).toEqual([
      'repsMax:min_greater_than_max',
    ]);
    expect(validateRule({ ...double, repsMax: 31, sets: 11 })).toEqual([
      'sets:sets_out_of_range',
      'repsMax:reps_out_of_range',
    ]);
    expect(validateRule(linear)).toEqual([]);
    expect(validateRule({ ...linear, reps: 0 })).toEqual(['reps:reps_out_of_range']);
  });

  it('a double variant takes double slots (or own free ones); a 1RM method none of them', () => {
    const slots = [
      { path: 'sessions.0.exercises.0', rules: { mass: double } },
      { path: 'sessions.0.exercises.1', rules: { mass: { type: 'repWave' } } },
      { path: 'sessions.1.exercises.0', rules: { mass: { type: 'free' } } },
    ];
    expect(validateProgression({ mass: { type: 'double' } }, ['mass'], slots)).toEqual([
      'sessions.0.exercises.1.rules.mass:rule_mismatch',
    ]);
    expect(
      validateProgression({ mass: { type: 'waveReview', increments: [2.5] } }, ['mass'], slots),
    ).toEqual(['sessions.0.exercises.0.rules.mass:rule_mismatch']);
    expect(
      validateProgression({ s: { type: 'linear' } }, ['s'], [{ path: 'x', rules: { s: linear } }]),
    ).toEqual([]);
  });
});
