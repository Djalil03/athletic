import { kcalMismatch, validateFood } from '@athletic/core';
import { describe, expect, it } from 'vitest';
import { SEED_FOODS } from './index.js';

/** Our own base (task 040): the criteria the owner checks it by. */
describe('seed foods', () => {
  it('has ~200 products and ~50 dishes with unique slugs', () => {
    const products = SEED_FOODS.filter((f) => f.type === 'product');
    const dishes = SEED_FOODS.filter((f) => f.type === 'dish');
    expect(products.length).toBeGreaterThanOrEqual(190);
    expect(dishes.length).toBeGreaterThanOrEqual(50);
    expect(new Set(SEED_FOODS.map((f) => f.slug)).size).toBe(SEED_FOODS.length);
  });

  it('every food is valid, named in ru / kk / en and has a measure', () => {
    for (const f of SEED_FOODS) {
      expect(validateFood({ ...f, name: f.ru }), f.slug).toEqual([]);
      for (const name of [f.ru, f.kk, f.en]) expect(name.trim(), f.slug).not.toBe('');
      expect(f.measures.length, f.slug).toBeGreaterThan(0);
    }
  });

  it('macros add up to kcal within ±15 %', () => {
    expect(SEED_FOODS.filter((f) => kcalMismatch(f)).map((f) => f.slug)).toEqual([]);
  });

  it('a dish has a portion, and says where its average comes from', () => {
    for (const d of SEED_FOODS.filter((f) => f.type === 'dish')) {
      expect(
        d.measures.some((m) => m.key === 'portion'),
        d.slug,
      ).toBe(true);
      expect(d.source, d.slug).toBeTruthy();
    }
    const measure = (slug: string, key: string) =>
      SEED_FOODS.find((f) => f.slug === slug)?.measures.find((m) => m.key === key)?.grams;
    expect(measure('plov', 'portion')).toBe(300);
    expect(measure('manty', 'piece')).toBe(45);
    expect(measure('baursak', 'piece')).toBe(20);
  });
});
