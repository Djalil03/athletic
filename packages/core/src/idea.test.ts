import { describe, expect, it } from 'vitest';
import { suggestIdea } from './idea';

const chicken = { id: 'chicken', kcal: 165, protein: 31, fat: 3.6, carbs: 0, portionGrams: 150 };
const curd = { id: 'curd', kcal: 121, protein: 17.2, fat: 5, carbs: 1.8, portionGrams: 200 };
const buckwheat = {
  id: 'buckwheat',
  kcal: 110,
  protein: 4.2,
  fat: 1.1,
  carbs: 21.3,
  portionGrams: 200,
};
const apple = { id: 'apple', kcal: 52, protein: 0.3, fat: 0.2, carbs: 14, portionGrams: 180 };

describe('suggestIdea (task 047, N7)', () => {
  it('1 600 kcal and 120 g of protein left → chicken and buckwheat within the kcal', () => {
    const idea = suggestIdea({
      remaining: { kcal: 1600, protein: 120 },
      proteins: [chicken, curd, apple],
      sides: [buckwheat],
    })!;
    expect(idea.items.map((i) => i.food.id)).toEqual(['chicken', 'buckwheat']);
    expect(idea.kcal).toBeLessThanOrEqual(1600);
    // The most protein: the largest portions, 225 g of chicken (150 + 50 %) and 300 g of buckwheat.
    expect(idea.items.map((i) => i.grams)).toEqual([225, 300]);
    expect(idea).toMatchObject({ kcal: 701, protein: 82.4 });
    expect(idea.items.every((i) => i.grams % 25 === 0)).toBe(true);
  });

  it('little left: within the kcal, the portions get smaller; nothing fits — the protein alone', () => {
    const idea = suggestIdea({
      remaining: { kcal: 400, protein: 40 },
      proteins: [chicken],
      sides: [buckwheat],
    })!;
    expect(idea.kcal).toBeLessThanOrEqual(400);
    expect(idea.items).toHaveLength(2);
    const alone = suggestIdea({
      remaining: { kcal: 320, protein: 40 },
      proteins: [chicken],
      sides: [{ ...buckwheat, kcal: 600 }],
    })!;
    expect(alone.items.map((i) => i.food.id)).toEqual(['chicken']);
  });

  it('under 300 kcal or 20 g of protein left, or nothing to offer — null', () => {
    expect(
      suggestIdea({ remaining: { kcal: 200, protein: 50 }, proteins: [chicken], sides: [] }),
    ).toBeNull();
    expect(
      suggestIdea({ remaining: { kcal: 900, protein: 15 }, proteins: [chicken], sides: [] }),
    ).toBeNull();
    // An apple is no source of protein.
    expect(
      suggestIdea({ remaining: { kcal: 900, protein: 60 }, proteins: [apple], sides: [] }),
    ).toBeNull();
  });
});
