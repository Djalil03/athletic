import { describe, expect, it } from 'vitest';
import type { Food } from './food.js';
import { basicItems, gramsInBase, modelItems, resolveMealItem, sanePer100 } from './meal-parse.js';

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

  it('per100 that cannot be food is dropped: the line is unknown (task 058)', () => {
    const per100 = (p: object) =>
      modelItems({ items: [{ name: 'x', amount: 100, unit: 'g', per100: p }] })[0]?.per100;
    expect(per100({ kcal: 5000, protein: 1, fat: 1, carbs: 1 })).toBeUndefined();
    // Pure fat is the most there is: 900 kcal passes, 901 does not.
    expect(sanePer100({ kcal: 900, protein: 0, fat: 100, carbs: 0 })).toBe(true);
    expect(sanePer100({ kcal: 901, protein: 0, fat: 100, carbs: 0 })).toBe(false);
    // A macro over 100 g.
    expect(sanePer100({ kcal: 404, protein: 101, fat: 0, carbs: 0 })).toBe(false);
    // Macros over 100 g in all.
    expect(sanePer100({ kcal: 410, protein: 30, fat: 10, carbs: 50 })).toBe(true);
    expect(sanePer100({ kcal: 454, protein: 30, fat: 10, carbs: 61 })).toBe(false);
    // kcal off 4·P + 9·F + 4·C (229): by both more than 25 % and more than 40 kcal.
    const pie = { protein: 10, fat: 9, carbs: 27 };
    expect(sanePer100({ kcal: 300, ...pie })).toBe(true);
    expect(sanePer100({ kcal: 320, ...pie })).toBe(false);
    expect(sanePer100({ kcal: 150, ...pie })).toBe(false);
    // Small values: 30 kcal off is under 40 — a cucumber guess stays.
    expect(sanePer100({ kcal: 45, protein: 1, fat: 0, carbs: 3 })).toBe(true);
    expect(per100({ kcal: 230, ...pie })).toEqual({ kcal: 230, ...pie });
  });

  it('the basic reading: the words are the name', () => {
    expect(basicItems('3 манты и кефир')).toEqual([
      { text: 'манты', name: 'манты', amount: 3, unit: 'pcs', amountEstimated: false },
      { text: 'кефир', name: 'кефир', amountEstimated: true },
    ]);
  });
});
