import { describe, expect, it } from 'vitest';
import type { Food } from './food.js';
import { basicItems, gramsInBase, modelItems, resolveMealItem } from './meal-parse.js';

const food = (patch: Partial<Food>): Food => ({
  id: 'f',
  slug: null,
  type: 'product',
  source: 'athletic',
  ownerId: null,
  barcode: null,
  brand: null,
  kcal: 100,
  protein: 10,
  fat: 5,
  carbs: 2,
  measures: [],
  hidden: false,
  translations: [],
  ...patch,
});
const MANTY = food({
  id: 'manty',
  measures: [
    { key: 'piece', grams: 45 },
    { key: 'portion', grams: 250 },
  ],
});
const POTATO = food({ id: 'potato', kcal: 82, measures: [{ key: 'portion', grams: 200 }] });
const KEFIR = food({ id: 'kefir', measures: [{ key: 'cup', grams: 250 }] });

describe('reading a meal in words (task 055)', () => {
  it('grams by the measure said, or the usual portion', () => {
    expect(
      gramsInBase(MANTY, {
        text: 'манты',
        name: 'манты',
        amount: 3,
        unit: 'pcs',
        amountEstimated: false,
      }),
    ).toBe(135);
    expect(gramsInBase(POTATO, { text: 'картошка', name: 'картошка', amountEstimated: true })).toBe(
      200,
    );
    // A cup of kefir: no amount said, the cup.
    expect(
      gramsInBase(KEFIR, { text: 'кефир', name: 'кефир', unit: 'cup', amountEstimated: true }),
    ).toBe(250);
    // No piece measure: the usual portion per piece.
    expect(
      gramsInBase(POTATO, {
        text: 'картошка',
        name: 'картошка',
        amount: 2,
        unit: 'pcs',
        amountEstimated: false,
      }),
    ).toBe(400);
    expect(
      gramsInBase(POTATO, {
        text: 'картошка',
        name: 'картошка',
        amount: 150,
        unit: 'g',
        amountEstimated: false,
      }),
    ).toBe(150);
    expect(
      gramsInBase(POTATO, { text: 'картошка', name: 'картошка', size: 1.3, amountEstimated: true }),
    ).toBe(260);
  });

  it('from the base, an estimate, or unknown; over 3 kg asks to be confirmed', () => {
    const base = resolveMealItem(
      { text: 'картошка', name: 'картошка', amountEstimated: true },
      { food: POTATO, name: 'Картофель отварной' },
    );
    expect(base).toMatchObject({
      source: 'base',
      foodId: 'potato',
      name: 'Картофель отварной',
      grams: 200,
      kcal: 164,
    });
    const estimate = resolveMealItem(
      {
        text: 'хинкали',
        name: 'хинкали',
        amount: 5,
        unit: 'pcs',
        amountEstimated: false,
        per100: { kcal: 230, protein: 10, fat: 9, carbs: 27 },
      },
      null,
    );
    expect(estimate).toMatchObject({ source: 'estimate', foodId: null, grams: 500, kcal: 1150 });
    expect(
      resolveMealItem({ text: 'нечто', name: 'нечто', amountEstimated: true }, null),
    ).toMatchObject({ source: 'unknown', kcal: 0 });
    expect(
      resolveMealItem(
        { text: 'картошка', name: 'картошка', amount: 3500, unit: 'g', amountEstimated: false },
        { food: POTATO, name: 'Картофель' },
      ).needsConfirm,
    ).toBe(true);
  });

  it('the model’s answer is read strictly; anything else throws', () => {
    expect(
      modelItems({
        items: [
          { name: 'манты', amount: 3, unit: 'pcs', amountEstimated: false },
          {
            name: 'кефир',
            amount: 1,
            unit: 'cup',
            amountEstimated: true,
            per100: { kcal: 40, protein: 3, fat: 1, carbs: 4 },
          },
        ],
      }),
    ).toEqual([
      { text: 'манты', name: 'манты', amount: 3, unit: 'pcs', amountEstimated: false },
      {
        text: 'кефир',
        name: 'кефир',
        amount: 1,
        unit: 'cup',
        amountEstimated: true,
        per100: { kcal: 40, protein: 3, fat: 1, carbs: 4 },
      },
    ]);
    for (const bad of [null, 'text', { items: [] }, { items: [{ amount: 3 }] }, { other: 1 }])
      expect(() => modelItems(bad)).toThrow();
  });

  it('the basic reading: the words are the name', () => {
    expect(basicItems('3 манты и кефир')).toEqual([
      { text: 'манты', name: 'манты', amount: 3, unit: 'pcs', amountEstimated: false },
      { text: 'кефир', name: 'кефир', amountEstimated: true },
    ]);
  });
});
