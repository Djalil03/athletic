import { describe, expect, it } from 'vitest';
import {
  amountOf,
  assertDiaryDate,
  assertHistoryRange,
  planMeals,
  resolveAmount,
  type Meal,
} from './diary.js';
import type { Food } from './food.js';

const manty: Food = {
  id: 'f1',
  slug: 'manty',
  type: 'dish',
  source: 'athletic',
  ownerId: null,
  barcode: null,
  brand: null,
  kcal: 211,
  protein: 10,
  fat: 11,
  carbs: 18,
  measures: [
    { key: 'piece', grams: 45 },
    { key: 'portion', grams: 250 },
  ],
  hidden: false,
  translations: [],
};

const meal = (id: string, position: number, extra: Partial<Meal> = {}): Meal => ({
  id,
  key: null,
  name: `Приём ${id}`,
  position,
  hidden: false,
  ...extra,
});

describe('diary amounts (task 042)', () => {
  it('«2 штуки манты» by the measure, grams as they are, over 3 kg asks', () => {
    expect(resolveAmount(manty, { measureKey: 'piece', amount: 2 }, false)).toEqual({
      grams: 90,
      measureKey: 'piece',
      measureAmount: 2,
    });
    expect(resolveAmount(manty, { grams: 150 }, false)).toEqual({
      grams: 150,
      measureKey: null,
      measureAmount: null,
    });
    expect(() => resolveAmount(manty, { measureKey: 'cup', amount: 1 }, false)).toThrow(
      'invalid_amount',
    );
    expect(() => resolveAmount(manty, { measureKey: 'piece', amount: 1.2 }, false)).toThrow(
      'invalid_amount',
    );
    expect(() => resolveAmount(manty, { grams: 3500 }, false)).toThrow('amount_too_large');
    expect(resolveAmount(manty, { grams: 3500 }, true).grams).toBe(3500);
    expect(() => amountOf({ grams: 100, measureKey: 'piece', amount: 1 })).toThrow(
      'invalid_amount',
    );
    expect(() => amountOf({ measureKey: 'piece' })).toThrow('invalid_amount');
  });

  it('dates: up to tomorrow; written up to 30 days back, read further', () => {
    expect(() => assertDiaryDate('2026-10-23', '2026-10-22', true)).not.toThrow();
    expect(() => assertDiaryDate('2026-10-24', '2026-10-22', false)).toThrow('date_out_of_range');
    expect(() => assertDiaryDate('2026-09-21', '2026-10-22', true)).not.toThrow();
    expect(() => assertDiaryDate('2026-09-01', '2026-10-22', true)).toThrow('date_out_of_range');
    expect(() => assertDiaryDate('2025-01-01', '2026-10-22', false)).not.toThrow();
    expect(() => assertDiaryDate('2026-02-30', '2026-10-22', false)).toThrow('date_out_of_range');
    expect(() => assertHistoryRange('2026-10-22', '2026-10-01', '2026-10-22')).toThrow();
    expect(() => assertHistoryRange('2024-10-01', '2026-10-01', '2026-10-22')).toThrow();
  });
});

describe('planMeals', () => {
  const current = [
    meal('a', 0, { key: 'breakfast', name: null }),
    meal('b', 1),
    meal('c', 2),
    meal('h', 3, { hidden: true }),
  ];

  it('the order of the list; a new one; renamed; left out → removed; a default keeps its key', () => {
    expect(
      planMeals(current, [{ id: 'b' }, { id: 'a', name: ' Ранний завтрак ' }, { name: 'Полдник' }]),
    ).toEqual({
      shown: [
        { id: 'b', key: null, name: 'Приём b' },
        { id: 'a', key: 'breakfast', name: 'Ранний завтрак' },
        { id: null, key: null, name: 'Полдник' },
      ],
      removed: ['c'],
    });
    // A hidden one comes back when listed; a default back to its own name with null.
    expect(planMeals(current, [{ id: 'h' }, { id: 'a', name: null }]).shown).toEqual([
      { id: 'h', key: null, name: 'Приём h' },
      { id: 'a', key: 'breakfast', name: null },
    ]);
  });

  it('at most 8; a name for each; known ids; not empty', () => {
    expect(() =>
      planMeals(
        current,
        Array.from({ length: 9 }, (_, i) => ({ name: `M${String(i)}` })),
      ),
    ).toThrow('too_many_meals');
    try {
      planMeals(current, [{ name: ' ' }, { id: 'zz' }, { id: 'b' }, { id: 'b' }]);
      expect.unreachable();
    } catch (e) {
      expect((e as { details: unknown }).details).toEqual([
        { path: 'meals.0.name', code: 'required' },
        { path: 'meals.1.id', code: 'unknown' },
        { path: 'meals.1.name', code: 'required' },
        { path: 'meals.3.id', code: 'unknown' },
      ]);
    }
    expect(() => planMeals(current, [])).toThrow('invalid_meals');
  });
});
