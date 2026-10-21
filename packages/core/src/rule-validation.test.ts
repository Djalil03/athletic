import { describe, expect, it } from 'vitest';
import { parseRuleError, planCycle, validateRule, type ProgressionRule } from './index';

const strengthWave: ProgressionRule = {
  type: 'repWave',
  sets: 3,
  weeks: [{ reps: [6, 8] }, { reps: [4, 5] }, { reps: [2, 3] }, { deload: true, percent: 0.6 }],
};

describe('validateRule', () => {
  it('accepts every rule type as the seed uses them', () => {
    const rules: ProgressionRule[] = [
      strengthWave,
      { type: 'blockStep', sets: 5, repsByBlock: [10, 9, 8], intensity: 0.89 },
      { type: 'straight', sets: 3, reps: 6, intensity: 0.85 },
      { type: 'percentWeeks', sets: 5, reps: 3, percents: [0.7, 0.75, 0.8, 0.6] },
    ];
    for (const rule of rules) expect(validateRule(rule)).toEqual([]);
  });

  it('a week of 8–6 is min > max at that week', () => {
    const rule = { ...strengthWave, weeks: [{ reps: [8, 6] }] };
    expect(validateRule(rule)).toEqual(['weeks.0.reps:min_greater_than_max']);
  });

  it('empty lists', () => {
    expect(validateRule({ type: 'repWave', sets: 3, weeks: [] })).toEqual(['weeks:empty']);
    expect(validateRule({ type: 'blockStep', sets: 3, repsByBlock: [] })).toEqual([
      'repsByBlock:empty',
    ]);
    expect(validateRule({ type: 'percentWeeks', sets: 3, reps: 3 })).toEqual(['percents:empty']);
  });

  it('percent outside 0.3–1.0', () => {
    const deload = { ...strengthWave, weeks: [{ deload: true, percent: 0.2 }] };
    expect(validateRule(deload)).toEqual(['weeks.0.percent:percent_out_of_range']);
    const table = { type: 'percentWeeks', sets: 3, reps: 3, percents: [0.7, 1.1] };
    expect(validateRule(table)).toEqual(['percents.1:percent_out_of_range']);
  });

  it('reps outside 1–20, fractional or missing', () => {
    expect(validateRule({ type: 'straight', sets: 3, reps: 25 })).toEqual([
      'reps:reps_out_of_range',
    ]);
    expect(validateRule({ type: 'straight', sets: 3, reps: 0 })).toEqual([
      'reps:reps_out_of_range',
    ]);
    expect(validateRule({ type: 'blockStep', sets: 3, repsByBlock: [10, 7.5] })).toEqual([
      'repsByBlock.1:reps_out_of_range',
    ]);
    expect(validateRule({ ...strengthWave, weeks: [{}] })).toEqual([
      'weeks.0.reps:reps_out_of_range',
    ]);
  });

  it('sets and intensity', () => {
    expect(validateRule({ type: 'straight', sets: 0, reps: 5, intensity: 2 })).toEqual([
      'sets:sets_out_of_range',
      'intensity:intensity_out_of_range',
    ]);
  });

  it('not a rule at all', () => {
    expect(validateRule(null)).toEqual([':not_an_object']);
    expect(validateRule({ type: 'pyramid' })).toEqual(['type:unknown_type']);
  });

  it('errors split into path and code', () => {
    expect(parseRuleError('weeks.0.reps:min_greater_than_max')).toEqual({
      path: 'weeks.0.reps',
      code: 'min_greater_than_max',
    });
    expect(parseRuleError(':not_an_object')).toEqual({ path: '', code: 'not_an_object' });
  });
});

describe('planCycle', () => {
  it('plans every week of every block (3 × 4 = 12 rows), deload on week 4', () => {
    const rows = planCycle(
      strengthWave,
      { blocks: 3, weeksPerBlock: 4 },
      {
        oneRepMax: 100,
        exercise: { bodyweightLoaded: false },
      },
    );
    expect(rows).toHaveLength(12);
    expect(rows.map((r) => [r.block, r.week]).slice(0, 5)).toEqual([
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 0],
    ]);
    expect(rows.filter((r) => r.deload).map((r) => r.week)).toEqual([3, 3, 3]);
    expect(rows[3]!.load.percent).toBe(0.6);
  });
});
