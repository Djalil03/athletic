import type { Per100 } from './foods';

/**
 * The food diary (task 042, SPEC nutrition 5): what an entry of so many grams gives, the totals
 * of a meal and a day, and how they stand against the targets.
 */

/** kcal and grams of protein, fat and carbohydrates (of an entry, a meal, a day or the targets). */
export type Nutrients = Per100;

/** Default meals of a new diary, by key (the clients translate them until renamed). */
export const DEFAULT_MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type DefaultMeal = (typeof DEFAULT_MEALS)[number];

export const DIARY_LIMITS = {
  /** Meals one may have (SPEC nutrition decision 2). */
  meals: 8,
  mealName: 40,
  /** Grams of one entry above which «Точно {n} г?» is asked (SPEC nutrition 8). */
  confirmGrams: 3000,
  /** Grams of one entry, confirmed or not. */
  maxGrams: 20000,
  /** Measures are counted in halves: «1,5 порции». */
  amountStep: 0.5,
  maxAmount: 100,
} as const;

const round1 = (n: number) => Math.round(n * 10) / 10;
const ZERO: Nutrients = { kcal: 0, protein: 0, fat: 0, carbs: 0 };

/** What so many grams of a food give: per 100 g × grams / 100, to 0,1. */
export function nutrientsOf(per100: Per100, grams: number): Nutrients {
  const k = grams / 100;
  return {
    kcal: round1(per100.kcal * k),
    protein: round1(per100.protein * k),
    fat: round1(per100.fat * k),
    carbs: round1(per100.carbs * k),
  };
}

/** The sum of entries (a meal) or of meals (a day), to 0,1. */
export function sumNutrients(items: readonly Nutrients[]): Nutrients {
  const total = items.reduce(
    (s, n) => ({
      kcal: s.kcal + n.kcal,
      protein: s.protein + n.protein,
      fat: s.fat + n.fat,
      carbs: s.carbs + n.carbs,
    }),
    ZERO,
  );
  return {
    kcal: round1(total.kcal),
    protein: round1(total.protein),
    fat: round1(total.fat),
    carbs: round1(total.carbs),
  };
}

/**
 * Eaten against the targets, per nutrient: positive = over («+120 ккал», not an error),
 * negative = still to eat.
 */
export function againstTargets(eaten: Nutrients, targets: Nutrients): Nutrients {
  return {
    kcal: round1(eaten.kcal - targets.kcal),
    protein: round1(eaten.protein - targets.protein),
    fat: round1(eaten.fat - targets.fat),
    carbs: round1(eaten.carbs - targets.carbs),
  };
}

export type AmountError = 'invalid_amount' | 'amount_too_large';

/**
 * The amount of an entry: grams, or so many of a measure (steps of 0,5). Over 3 kg needs
 * `confirm` (SPEC nutrition 8).
 */
export function checkAmount(grams: number, confirm = false): AmountError | null {
  if (!Number.isFinite(grams) || grams <= 0 || grams > DIARY_LIMITS.maxGrams)
    return 'invalid_amount';
  if (grams > DIARY_LIMITS.confirmGrams && !confirm) return 'amount_too_large';
  return null;
}

/** A count of a measure: more than 0, in halves, at most 100. */
export const validMeasureAmount = (amount: number) =>
  Number.isFinite(amount) &&
  amount > 0 &&
  amount <= DIARY_LIMITS.maxAmount &&
  Number.isInteger(amount / DIARY_LIMITS.amountStep);

/** A meal's name: not blank, at most 40 characters. */
export const validMealName = (name: string) =>
  name.trim().length > 0 && name.trim().length <= DIARY_LIMITS.mealName;
