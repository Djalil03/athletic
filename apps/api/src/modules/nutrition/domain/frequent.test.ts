import { describe, expect, it } from 'vitest';
import type { FoodEntry } from './diary.js';
import { frequentOf, type FoodPin } from './frequent.js';

let n = 0;
/** An entry of the breakfast; the later in the list, the older. */
const entry = (foodId: string, patch: Partial<FoodEntry> = {}): FoodEntry => ({
  id: `e${String(++n)}`,
  date: '2026-10-20',
  mealId: 'breakfast',
  foodId,
  grams: 100,
  measureKey: null,
  measureAmount: null,
  nutrients: { kcal: 100, protein: 10, fat: 1, carbs: 1 },
  clientId: `c${String(n)}`,
  copiedFrom: null,
  ...patch,
});
const pin = (foodId: string, position: number): FoodPin => ({
  id: `p-${foodId}`,
  mealId: 'breakfast',
  foodId,
  position,
});

describe('frequentOf (task 054)', () => {
  it('cottage cheese 3, eggs 2, banana 1 → that order; a pinned kefir first', () => {
    const entries = [
      entry('banana'),
      entry('eggs', { measureKey: 'piece', measureAmount: 2, grams: 110 }),
      entry('cottage', { grams: 200 }),
      entry('eggs'),
      entry('cottage'),
      entry('cottage'),
    ];
    const items = frequentOf(entries, [pin('kefir', 0)], new Map());
    expect(items.map((i) => i.foodId)).toEqual(['kefir', 'cottage', 'eggs', 'banana']);
    // The last amount: eggs «2 шт», cottage cheese 200 g; kefir never written — none.
    expect(items[2].amount).toEqual({ grams: 110, measureKey: 'piece', measureAmount: 2 });
    expect(items[1].amount?.grams).toBe(200);
    expect(items[0]).toMatchObject({ pinId: 'p-kefir', amount: null });
  });

  it('a pinned food is not repeated; it takes its amount from another meal when this one has none', () => {
    const items = frequentOf(
      [entry('cottage'), entry('eggs')],
      [pin('eggs', 1), pin('kefir', 0)],
      new Map([['kefir', entry('kefir', { mealId: 'dinner', grams: 250 })]]),
    );
    expect(items.map((i) => i.foodId)).toEqual(['kefir', 'eggs', 'cottage']);
    expect(items[0].amount?.grams).toBe(250);
  });

  it('no more than 6 in all; a tie goes to the one written last', () => {
    const pins = ['a', 'b', 'c', 'd', 'e'].map((f, i) => pin(f, i));
    const items = frequentOf([entry('x'), entry('y')], pins, new Map());
    expect(items.map((i) => i.foodId)).toEqual(['a', 'b', 'c', 'd', 'e', 'x']);
  });

  it('nothing written and nothing pinned — nothing to show', () => {
    expect(frequentOf([], [], new Map())).toEqual([]);
  });
});
