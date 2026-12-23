import { describe, expect, it } from 'vitest';
import { MUSCLE_GROUPS, MUSCLES, STRENGTH_CATEGORIES, needsWeight } from './catalog';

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

describe('needsWeight (task 061)', () => {
  const ex = (equipment: string[], bodyweightLoaded = false) => ({ equipment, bodyweightLoaded });

  it('asks for a weight with a bar, dumbbells, a kettlebell, a cable, a machine or plates', () => {
    for (const e of [
      'barbell',
      'ez-bar',
      'dumbbells',
      'kettlebell',
      'cable',
      'machine',
      'loading-pin',
    ])
      expect(needsWeight(ex([e])), e).toBe(true);
    expect(needsWeight(ex(['bench', 'barbell']))).toBe(true);
  });

  it('does not ask for bands, the body, a bar to hang from and the like', () => {
    for (const e of ['bands', 'body-only', 'pull-up-bar', 'dip-bars', 'exercise-ball', 'other'])
      expect(needsWeight(ex([e])), e).toBe(false);
    expect(needsWeight(ex([]))).toBe(false);
    expect(needsWeight(ex(['bench', 'body-only']))).toBe(false);
  });

  it('leaves pull-ups and dips to their own «без веса» choice', () => {
    expect(needsWeight(ex(['pull-up-bar', 'dip-belt'], true))).toBe(false);
    expect(needsWeight(ex(['barbell'], true))).toBe(false);
  });
});
