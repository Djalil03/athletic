import { describe, expect, it } from 'vitest';
import type { ParsedFoodDto } from '@/shared/api';
import { dishNameOf, lineOf, per100Of, stepGrams, totalOf, withGrams } from './say';

const parsed = (patch: Partial<ParsedFoodDto>): ParsedFoodDto => ({
  text: 'картошка',
  foodId: 'potato',
  name: 'Картофель отварной',
  grams: 200,
  amount: null,
  unit: null,
  kcal: 164,
  protein: 4,
  fat: 0.8,
  carbs: 33.4,
  source: 'base',
  needsConfirm: false,
  amountEstimated: true,
  ...patch,
});

describe('«Словами» lines (task 056)', () => {
  it('grams step by 10 up to 100, by 25 after', () => {
    expect(stepGrams(90, 1)).toBe(100);
    expect(stepGrams(100, 1)).toBe(125);
    expect(stepGrams(125, -1)).toBe(100);
    expect(stepGrams(100, -1)).toBe(90);
    expect(stepGrams(10, -1)).toBe(10);
    expect(stepGrams(203, 1)).toBe(225);
  });

  it('new grams scale the values; the total leaves out what was not found', () => {
    const potato = withGrams(lineOf(parsed({}), 0), 250);
    expect(potato).toMatchObject({ grams: 250, kcal: 205, protein: 5, carbs: 41.8 });
    const unknown = lineOf(parsed({ source: 'unknown', kcal: 0, foodId: null }), 1);
    const chicken = lineOf(
      parsed({ foodId: 'chicken', grams: 150, kcal: 229.5, protein: 44.7, fat: 5.4, carbs: 0 }),
      2,
    );
    expect(totalOf([potato, unknown, chicken])).toEqual({
      kcal: 435,
      protein: 49.7,
      fat: 6.4,
      carbs: 41.8,
    });
  });

  it('an estimate per 100 g; a dish named from the phrase', () => {
    expect(
      per100Of(lineOf(parsed({ grams: 200, kcal: 300, protein: 2, fat: 18, carbs: 30 }), 0)),
    ).toEqual({
      kcal: 150,
      protein: 1,
      fat: 9,
      carbs: 15,
    });
    expect(dishNameOf('  картошка  вареная с курицей ')).toBe('Картошка вареная с курицей');
  });
});
