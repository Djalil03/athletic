import { describe, expect, it } from 'vitest';
import { ageOn, basalMetabolicRate, dailyTargets, validateNutritionProfile } from './nutrition';

const man = {
  sex: 'male' as const,
  weightKg: 80,
  heightCm: 180,
  ageYears: 30,
  activity: 'moderate' as const,
};

describe('daily targets (task 039)', () => {
  it('a man, 30, 180 cm, 80 kg, moderate, bulking: the numbers worked out by hand', () => {
    // BMR = 10·80 + 6,25·180 − 5·30 + 5 = 800 + 1125 − 150 + 5 = 1780.
    expect(basalMetabolicRate(man)).toBe(1780);
    // Maintenance 1780 × 1,55 = 2759; +10 % = 3034,9 → 3030 (to 10 kcal).
    // Protein 2,0 × 80 = 160 g, fat 0,9 × 80 = 72 g; carbs (3030 − 160·4 − 72·9) / 4 = 1742 / 4 = 435,5 → 436.
    expect(dailyTargets(man, 'bulk')).toEqual({ kcal: 3030, proteinG: 160, fatG: 72, carbsG: 436 });
  });

  it('cutting is −15 % of maintenance; maintaining is maintenance', () => {
    // 2759 → 2760; 2759 × 0,85 = 2345,15 → 2350.
    expect(dailyTargets(man, 'maintain').kcal).toBe(2760);
    expect(dailyTargets(man, 'cut')).toMatchObject({ kcal: 2350, proteinG: 160, fatG: 72 });
    // A woman: −161 instead of +5; an athlete × 1,9.
    const woman = {
      ...man,
      sex: 'female' as const,
      weightKg: 60,
      heightCm: 165,
      activity: 'athlete' as const,
    };
    // BMR = 600 + 1031,25 − 150 − 161 = 1320,25; × 1,9 = 2508,5 → 2510.
    expect(dailyTargets(woman, 'maintain')).toMatchObject({ kcal: 2510, proteinG: 120, fatG: 54 });
  });

  it('age in full years on the date', () => {
    expect(ageOn('1996-10-23', '2026-10-22')).toBe(29);
    expect(ageOn('1996-10-22', '2026-10-22')).toBe(30);
    expect(ageOn('1996-02-29', '2026-03-01')).toBe(30);
  });

  it('checks the questionnaire like the API', () => {
    const ok = {
      sex: 'male',
      birthDate: '1996-05-01',
      heightCm: 180,
      activity: 'moderate',
      goal: 'bulk',
      customTargets: null,
    };
    expect(validateNutritionProfile(ok, '2026-10-22')).toEqual([]);
    expect(
      validateNutritionProfile(
        {
          sex: 'x',
          birthDate: '2020-01-01',
          heightCm: 90,
          activity: 'veryHigh',
          goal: 'lose',
          customTargets: { kcal: 500, proteinG: 150, fatG: -1, carbsG: 200 },
        },
        '2026-10-22',
      ),
    ).toEqual([
      'sex:invalid',
      'birthDate:out_of_range',
      'heightCm:out_of_range',
      'activity:invalid',
      'goal:invalid',
      'customTargets.kcal:out_of_range',
      'customTargets.fatG:out_of_range',
    ]);
  });
});
