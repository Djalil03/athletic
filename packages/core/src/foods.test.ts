import { describe, expect, it } from 'vitest';
import { gramsOf, kcalMismatch, packGrams, validateFood } from './foods';

describe('foods (task 040)', () => {
  it('flags a label whose macros do not add up to its kcal (±15 %, ±10 kcal at least)', () => {
    // Buckwheat, cooked: 4·4,2 + 4·21,3 + 9·1,1 = 111,9 against 110.
    expect(kcalMismatch({ kcal: 110, protein: 4.2, fat: 1.1, carbs: 21.3 })).toBe(false);
    // Lemon: acids, not macros — 44 against 29.
    expect(kcalMismatch({ kcal: 29, protein: 1.1, fat: 0.3, carbs: 9.3 })).toBe(true);
    // Tea: 1 kcal, nothing to compare.
    expect(kcalMismatch({ kcal: 1, protein: 0, fat: 0, carbs: 0.3 })).toBe(false);
  });

  it('checks an own food like the API', () => {
    const ok = {
      name: 'Творог 5 %',
      kcal: 121,
      protein: 17.2,
      fat: 5,
      carbs: 1.8,
      measures: [{ key: 'pack', grams: 200 }],
    };
    expect(validateFood(ok)).toEqual([]);
    expect(
      validateFood({
        name: ' ',
        kcal: 1000,
        protein: 60,
        fat: 30,
        carbs: 20,
        measures: [
          { key: 'bowl', grams: 300 },
          { key: 'pack', grams: 0 },
          { key: 'pack', grams: 100 },
        ],
      }),
    ).toEqual([
      'name:required',
      'kcal:out_of_range',
      'carbs:over_100',
      'measures.0.key:invalid',
      'measures.1.grams:out_of_range',
      'measures.2.key:duplicate',
    ]);
  });

  it('grams of «2 штуки манты» by the measure', () => {
    expect(gramsOf({ measure: { key: 'piece', grams: 45 }, count: 2 })).toBe(90);
    expect(gramsOf({ measure: { key: 'portion', grams: 300 }, count: 1.5 })).toBe(450);
    expect(gramsOf({ grams: 150 })).toBe(150);
  });
});

describe('packGrams (task 041)', () => {
  it('reads a label quantity as grams', () => {
    expect(packGrams('500 g')).toBe(500);
    expect(packGrams('500г')).toBe(500);
    expect(packGrams('400 g e')).toBe(400);
    expect(packGrams('400 g ℮')).toBe(400);
    expect(packGrams('1 кг')).toBe(1000);
    expect(packGrams('0,9 л')).toBe(900);
    expect(packGrams('930 мл')).toBe(930);
    expect(packGrams('33 cl')).toBe(330);
    expect(packGrams('6 x 30 g')).toBe(180);
    expect(packGrams('200 g (4 x 50 g)')).toBe(200);
    expect(packGrams('гр. 450')).toBeNull();
    expect(packGrams('1 шт')).toBeNull();
    expect(packGrams('25 kg')).toBeNull();
    expect(packGrams('')).toBeNull();
    expect(packGrams(null)).toBeNull();
  });
});
