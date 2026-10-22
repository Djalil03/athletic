import { describe, expect, it } from 'vitest';
import {
  againstTargets,
  checkAmount,
  nutrientsOf,
  sumNutrients,
  validMealName,
  validMeasureAmount,
} from './diary';

const plov = { kcal: 193, protein: 8, fat: 9, carbs: 20 };

describe('diary (task 042)', () => {
  it('an entry: 1 portion of plov (300 g) = 3 × per 100 g', () => {
    expect(nutrientsOf(plov, 300)).toEqual({ kcal: 579, protein: 24, fat: 27, carbs: 60 });
    expect(nutrientsOf({ kcal: 110, protein: 4.2, fat: 1.1, carbs: 21.3 }, 150)).toEqual({
      kcal: 165,
      protein: 6.3,
      fat: 1.7,
      carbs: 32,
    });
  });

  it('a meal and a day are the sums; over and under the targets', () => {
    const day = sumNutrients([
      nutrientsOf(plov, 300),
      { kcal: 0.1, protein: 0.2, fat: 0.1, carbs: 0.1 },
    ]);
    expect(day).toEqual({ kcal: 579.1, protein: 24.2, fat: 27.1, carbs: 60.1 });
    expect(sumNutrients([])).toEqual({ kcal: 0, protein: 0, fat: 0, carbs: 0 });
    expect(againstTargets(day, { kcal: 500, protein: 160, fat: 27.1, carbs: 300 })).toEqual({
      kcal: 79.1,
      protein: -135.8,
      fat: 0,
      carbs: -239.9,
    });
  });

  it('amounts: over 3 kg asks, a measure counts in halves; meal names', () => {
    expect(checkAmount(150)).toBeNull();
    expect(checkAmount(3000)).toBeNull();
    expect(checkAmount(3500)).toBe('amount_too_large');
    expect(checkAmount(3500, true)).toBeNull();
    expect(checkAmount(0)).toBe('invalid_amount');
    expect(checkAmount(Number.NaN)).toBe('invalid_amount');
    expect(checkAmount(25000, true)).toBe('invalid_amount');
    expect(validMeasureAmount(1.5)).toBe(true);
    expect(validMeasureAmount(1.3)).toBe(false);
    expect(validMeasureAmount(0)).toBe(false);
    expect(validMealName(' Полдник ')).toBe(true);
    expect(validMealName('  ')).toBe(false);
  });
});
