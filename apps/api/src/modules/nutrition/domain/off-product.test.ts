import { describe, expect, it } from 'vitest';
import { offProduct, RequestBudget } from './off-product.js';

const row = (fields: Record<string, unknown>) => (key: string) => fields[key];
const kefir = {
  code: '4600605012345',
  product_name: 'Kefir',
  product_name_ru: 'Кефир 2,5 %',
  brands: 'Простоквашино, Danone',
  quantity: '930 мл',
  'energy-kcal_100g': '53',
  proteins_100g: '2.9',
  fat_100g: '2.5',
  carbohydrates_100g: '4',
};

describe('offProduct (task 041)', () => {
  it('maps a line of the export: Russian name first, the first brand, the pack', () => {
    expect(offProduct(row(kefir))).toEqual({
      barcode: '4600605012345',
      names: { ru: 'Кефир 2,5 %' },
      brand: 'Простоквашино',
      kcal: 53,
      protein: 2.9,
      fat: 2.5,
      carbs: 4,
      measures: [{ key: 'pack', grams: 930 }],
    });
  });

  it('keeps the other languages when they differ, falls back to the own name', () => {
    const p = offProduct(
      row({
        ...kefir,
        product_name_ru: '',
        product_name_en: 'Kefir 2.5%',
        product_name_kk: 'Айран',
      }),
    );
    expect(p).toMatchObject({ names: { ru: 'Kefir', en: 'Kefir 2.5%', kk: 'Айран' } });
  });

  it('unescapes the HTML entities of the export', () => {
    expect(
      offProduct(
        row({
          ...kefir,
          brands: 'ОАО &quot;Тейковский молочный завод&quot;',
          product_name_ru: 'Сыр &amp; хлеб',
        }),
      ),
    ).toMatchObject({ brand: 'ОАО "Тейковский молочный завод"', names: { ru: 'Сыр & хлеб' } });
  });

  it('leaves out what cannot be shown', () => {
    expect(offProduct(row({ ...kefir, fat_100g: '' }))).toBe('no_nutrients');
    expect(offProduct(row({ ...kefir, product_name: '', product_name_ru: ' ' }))).toBe('no_name');
    expect(offProduct(row({ ...kefir, code: '12' }))).toBe('no_barcode');
    expect(offProduct(row({ ...kefir, carbohydrates_100g: '140' }))).toBe('invalid');
    // Numbers as the API sends them, and no pack measure from «1 шт».
    expect(
      offProduct(row({ ...kefir, quantity: '1 шт', 'energy-kcal_100g': 53, fat_100g: 2.5 })),
    ).toMatchObject({ kcal: 53, measures: [] });
  });
});

describe('RequestBudget', () => {
  it('allows 10 a minute, then again once the oldest is a minute old', () => {
    const budget = new RequestBudget(10, 60_000);
    for (let i = 0; i < 10; i++) expect(budget.take(i * 1000)).toBe(true);
    expect(budget.take(30_000)).toBe(false);
    expect(budget.take(59_999)).toBe(false);
    expect(budget.take(60_000)).toBe(true);
    expect(budget.take(60_001)).toBe(false);
  });
});
