import { describe, expect, it } from 'vitest';
import { ideaMeal, isIdeaProtein, isIdeaSide, suggestIdea } from './idea';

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

describe('the idea’s rules (task 057)', () => {
  const per100 = (kcal: number, protein: number, fat: number, carbs: number) => ({
    kcal,
    protein,
    fat,
    carbs,
  });

  it('protein: chicken breast and cottage cheese, not nuts or hard cheese', () => {
    expect(isIdeaProtein(per100(153, 29.8, 3.6, 0))).toBe(true);
    expect(isIdeaProtein(per100(121, 17.2, 5, 1.8))).toBe(true);
    expect(isIdeaProtein(per100(609, 18.6, 53, 13))).toBe(false);
    expect(isIdeaProtein(per100(363, 24.1, 29, 0.3))).toBe(false);
  });

  it('a side: cooked buckwheat and potatoes, not bread or dry buckwheat', () => {
    expect(isIdeaSide(per100(110, 4.2, 1.1, 21.3))).toBe(true);
    expect(isIdeaSide(per100(82, 2, 0.4, 16.7))).toBe(true);
    expect(isIdeaSide(per100(250, 8, 3, 49))).toBe(false);
    expect(isIdeaSide(per100(343, 12.6, 3.3, 62))).toBe(false);
  });

  it('the meal: the nearest empty one from now on, else the last one', () => {
    const meals = [
      { key: 'breakfast', position: 0, empty: false },
      { key: 'lunch', position: 1, empty: true },
      { key: 'dinner', position: 2, empty: true },
      { key: 'snack', position: 3, empty: false },
      { key: null, position: 4, empty: true },
    ];
    expect(ideaMeal(meals, '16:00')?.key).toBe('dinner');
    expect(ideaMeal(meals, '12:00')?.key).toBe('lunch');
    expect(ideaMeal(meals, '20:00')?.position).toBe(4);
    expect(ideaMeal([], '16:00')).toBeNull();
  });
});
