import { describe, expect, it } from 'vitest';
import type { ParsedFoodDto } from '@/shared/api';
import { dishNameOf, lineOf, per100Of, stepGrams, switchForm, totalOf, withGrams } from './say';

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

describe('dry ↔ cooked (task 065)', () => {
  const rice = (patch: Partial<ParsedFoodDto> = {}) =>
    parsed({
      foodId: 'rice-cooked',
      name: 'Рис отварной',
      form: 'cooked',
      grams: 200,
      unit: 'g',
      kcal: 260,
      protein: 5.4,
      fat: 0.6,
      carbs: 56.4,
      alternative: {
        foodId: 'rice-dry',
        name: 'Рис белый сухой',
        form: 'dry',
        grams: 200,
        per100: { kcal: 344, protein: 6.7, fat: 0.7, carbs: 78.9 },
      },
      ...patch,
    });

  it('the same grams, the other food and its values; and back', () => {
    const dry = switchForm(lineOf(rice(), 0));
    expect(dry).toMatchObject({
      foodId: 'rice-dry',
      name: 'Рис белый сухой',
      form: 'dry',
      grams: 200,
      kcal: 688,
      protein: 13.4,
      carbs: 157.8,
    });
    expect(dry.alternative).toMatchObject({ foodId: 'rice-cooked', form: 'cooked', grams: 200 });
    expect(switchForm(dry)).toMatchObject({ foodId: 'rice-cooked', form: 'cooked', kcal: 260 });
  });

  it('a portion said not in grams takes the other form’s own portion; grams set by hand stay', () => {
    const portion = rice({
      unit: 'portion',
      amount: 1,
      alternative: { ...rice().alternative!, grams: 80 },
    });
    expect(switchForm(lineOf(portion, 0))).toMatchObject({ grams: 80, kcal: 275 });
    const edited = withGrams(lineOf(portion, 0), 150);
    expect(switchForm(edited)).toMatchObject({ grams: 150, kcal: 516 });
  });

  it('a line with nothing to switch to stays as it is', () => {
    const line = lineOf(parsed({}), 0);
    expect(switchForm(line)).toBe(line);
  });
});
