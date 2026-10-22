import { describe, expect, it } from 'vitest';
import { MUSCLE_GROUPS, MUSCLES, STRENGTH_CATEGORIES } from './catalog';

describe('catalog vocabularies', () => {
  it('puts every muscle into exactly one filter group', () => {
    const grouped = Object.values(MUSCLE_GROUPS).flat();
    expect([...grouped].sort()).toEqual([...MUSCLES].sort());
    expect(new Set(grouped).size).toBe(grouped.length);
  });

  it('searches the strength kinds by default', () => {
    expect(STRENGTH_CATEGORIES).toEqual(['strength', 'powerlifting', 'olympic', 'strongman']);
  });
});
