import { describe, expect, it } from 'vitest';
import {
  programSessionMinutes,
  ruleShape,
  templateSessionMinutes,
  type TemplateSlot,
} from './duration';
import { estimateDuration } from './workout-v2';

const barbell = (rules: TemplateSlot['rules']): TemplateSlot => ({
  rules,
  mechanic: 'compound',
  equipment: ['barbell'],
  bodyweightLoaded: false,
});
const isolation = (rules: TemplateSlot['rules']): TemplateSlot => ({
  rules,
  mechanic: 'isolation',
  equipment: ['dumbbells'],
  bodyweightLoaded: false,
});

describe('ruleShape', () => {
  it('reads sets and reps of each kind of rule without a 1RM', () => {
    expect(ruleShape({ type: 'straight', sets: 4, reps: 6 })).toEqual({ sets: 4, reps: 6 });
    expect(ruleShape({ type: 'double', sets: 3, repsMin: 8, repsMax: 12 })).toEqual({
      sets: 3,
      reps: 8,
    });
    expect(ruleShape({ type: 'linear', sets: 5, reps: 5 })).toEqual({ sets: 5, reps: 5 });
    expect(ruleShape({ type: 'free', sets: 3 })).toEqual({ sets: 3, reps: 10 });
  });
});

describe('templateSessionMinutes (task 062)', () => {
  const rules = { strength: { type: 'straight', sets: 5, reps: 5 } } as const;

  it('is the same function the plan uses: sets × (40 s + rest), warm-up for a barbell first lift', () => {
    const slots = [barbell(rules), isolation({ strength: { type: 'free', sets: 3 } })];
    const direct = estimateDuration({
      exercises: [
        { sets: 5, reps: 5, mechanic: 'compound' },
        { sets: 3, reps: 10, mechanic: 'isolation' },
      ],
      warmup: true,
    });
    expect(templateSessionMinutes('strength', slots)).toBe(direct);
  });

  it('a variant the slot has no rule for falls back to the slot rule it has; no rules — null', () => {
    expect(templateSessionMinutes('volume', [barbell(rules)])).not.toBeNull();
    expect(templateSessionMinutes('strength', [barbell({})])).toBeNull();
    expect(programSessionMinutes('strength', [])).toBeNull();
  });
});

describe('programSessionMinutes', () => {
  it('is the mean over the sessions of the week, to 5 minutes', () => {
    const long = barbell({ s: { type: 'straight', sets: 8, reps: 5 } });
    const short = barbell({ s: { type: 'straight', sets: 2, reps: 5 } });
    const a = templateSessionMinutes('s', [long])!;
    const b = templateSessionMinutes('s', [short])!;
    const mean = programSessionMinutes('s', [[long], [short]])!;
    expect(mean % 5).toBe(0);
    expect(Math.abs(mean - (a + b) / 2)).toBeLessThanOrEqual(2.5);
  });
});
