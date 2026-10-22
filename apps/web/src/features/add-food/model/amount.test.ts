import { describe, expect, it } from 'vitest';
import { amountGrams, entryAmount, initialAmount, preview, switchMode } from './amount';

const plov = {
  kcal: 193,
  protein: 8,
  fat: 9,
  carbs: 20,
  measures: [{ key: 'portion' as const, grams: 300 }],
};
const manty = {
  kcal: 211,
  protein: 10,
  fat: 11,
  carbs: 18,
  measures: [
    { key: 'piece' as const, grams: 45 },
    { key: 'portion' as const, grams: 250 },
  ],
};
const curd = { kcal: 121, protein: 17.2, fat: 5, carbs: 1.8, measures: [] };

describe('add-food amounts (task 044)', () => {
  it('starts from one portion, else a piece, else 100 g', () => {
    expect(initialAmount(plov)).toMatchObject({ mode: 'measure', measureKey: 'portion', count: 1 });
    expect(initialAmount(manty)).toMatchObject({ measureKey: 'portion' });
    expect(initialAmount({ measures: [{ key: 'piece', grams: 45 }] })).toMatchObject({
      measureKey: 'piece',
    });
    expect(initialAmount(curd)).toMatchObject({ mode: 'grams', grams: '100' });
  });

  it('«плов, 1 порция» = 300 г · 579 ккал', () => {
    expect(preview(plov, initialAmount(plov))).toEqual({
      grams: 300,
      nutrients: { kcal: 579, protein: 24, fat: 27, carbs: 60 },
    });
  });

  it('«2 штуки манты» → 90 г; to grams and back keeps the quantity', () => {
    const two = { mode: 'measure' as const, grams: '', measureKey: 'piece' as const, count: 2 };
    expect(amountGrams(manty, two)).toBe(90);
    const grams = switchMode(manty, two, 'grams');
    expect(grams).toMatchObject({ mode: 'grams', grams: '90' });
    expect(switchMode(manty, { ...grams, grams: '150' }, 'measure')).toMatchObject({
      mode: 'measure',
      measureKey: 'piece',
      count: 3.5,
    });
    expect(switchMode(manty, { ...grams, grams: '10' }, 'measure').count).toBe(0.5);
    expect(entryAmount(two, manty)).toEqual({ measureKey: 'piece', amount: 2 });
    expect(entryAmount({ ...grams, grams: '150,5' }, manty)).toEqual({ grams: 150.5 });
  });

  it('no preview while the grams are not a number', () => {
    expect(preview(curd, { mode: 'grams', grams: '', measureKey: null, count: 1 })).toBeNull();
    expect(preview(curd, { mode: 'grams', grams: '0', measureKey: null, count: 1 })).toBeNull();
  });
});
