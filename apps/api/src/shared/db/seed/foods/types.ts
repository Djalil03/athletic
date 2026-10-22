import type { FoodType, MeasureKey } from '@athletic/core';

/** A food of our own base as the seed writes it (task 040). */
export interface SeedFood {
  slug: string;
  type: FoodType;
  /** Per 100 g. */
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  measures: { key: MeasureKey; grams: number }[];
  ru: string;
  /** A draft for the read-through. */
  kk: string;
  en: string;
  /** Russian alternatives the search should find it by. */
  aliases: string[];
  /** Dishes: where the average and the portion come from. */
  source?: string;
}
