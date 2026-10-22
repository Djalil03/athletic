import {
  validateFood,
  type FoodSource,
  type FoodType,
  type Locale,
  type Measure,
} from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import { InvalidFoodError } from './errors.js';

export interface FoodTranslation {
  locale: Locale;
  name: string;
  aliases: string[];
  status: 'machine' | 'reviewed';
}

/** A product or a dish (task 040, SPEC nutrition 6): per 100 g, with household measures. */
export interface Food {
  id: Id;
  /** Our own base: what the seed knows it by; null for the rest. */
  slug: string | null;
  type: FoodType;
  source: FoodSource;
  /** source = user: seen by its author only. */
  ownerId: Id | null;
  barcode: string | null;
  brand: string | null;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  measures: Measure[];
  hidden: boolean;
  translations: FoodTranslation[];
}

/** «Мой продукт»: a name, the label's values per 100 g, measures if the athlete wants them. */
export interface OwnFoodInput {
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  measures: Measure[];
}

/** What the client sent: the measure keys are checked by core. */
export type OwnFoodDraft = Omit<OwnFoodInput, 'measures'> & {
  measures: { key: string; grams: number }[];
};

/** The own food as it is stored, or 400 invalid_food with the fields (core validateFood). */
export function checkOwnFood(input: OwnFoodDraft): OwnFoodInput {
  const errors = validateFood(input);
  if (errors.length)
    throw new InvalidFoodError(
      errors.map((e) => {
        const [path = '', code = ''] = e.split(':');
        return { path, code };
      }),
    );
  return { ...input, name: input.name.trim(), measures: input.measures as Measure[] };
}

export const FOOD_SCOPES = ['all', 'recent', 'mine'] as const;
export type FoodScope = (typeof FOOD_SCOPES)[number];

/** A search of the foods (SPEC nutrition 6): a text with typos forgiven, a page at a time. */
export interface FoodSearch {
  /** Name or alias in the user's language, then Russian, then English. */
  query: string | null;
  type: FoodType | null;
  /** The tabs of the search (044): my recent ones, my own ones, or everything. */
  scope: FoodScope;
  offset: number;
  limit: number;
}

export const FOOD_SEARCH_SETTINGS = {
  /** pg_trgm similarity (or word similarity) a name or alias needs to match. */
  similarity: 0.3,
  /** From here a match outranks the source: our base first only among equally good ones. */
  goodMatch: 0.6,
  /** Days a food in the diary counts as one of «мои недавние». */
  recentDays: 30,
  limit: 20,
  maxLimit: 50,
};
