import {
  nutrientsOf,
  sumNutrients,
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
  /** Dry or cooked, where the food has the other form in the base (task 065). */
  form?: 'dry' | 'cooked' | null;
  /** The same food the other way round: its dry for a cooked one and back. */
  counterpartId?: Id | null;
  /** «Моё блюдо» (task 056): what it is made of; none for the rest. */
  ingredients?: FoodIngredient[] | null;
  /** When it last changed: the admin's form is checked against it (task 063). */
  updatedAt?: Date;
}

export interface FoodIngredient {
  foodId: Id;
  grams: number;
}

/** «Моё блюдо» (SPEC app-v2 N6): up to so many parts, each up to so many grams. */
export const DISH = { maxIngredients: 20, maxGrams: 3000 } as const;

/** «Мой продукт»: a name, the label's values per 100 g, measures if the athlete wants them. */
export interface OwnFoodInput {
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  measures: Measure[];
  /** «Моё блюдо» (056): a dish, with what it is made of. */
  type?: FoodType;
  /** One's own: user, or estimate — the model's «примерно» until corrected (058). */
  source?: 'user' | 'estimate';
  ingredients?: FoodIngredient[] | null;
}

/**
 * A dish of one's own from its parts (task 056, SPEC app-v2 N6): the values per 100 g of the
 * whole, and «1 порция» = all its grams. 400 invalid_food when the parts do not make a dish.
 */
export function dishOf(
  name: string,
  parts: readonly { food: Food; grams: number }[],
): OwnFoodInput {
  if (parts.length === 0 || parts.length > DISH.maxIngredients)
    throw new InvalidFoodError([{ path: 'ingredients', code: 'out_of_range' }]);
  parts.forEach((p, i) => {
    if (!(p.grams > 0) || p.grams > DISH.maxGrams)
      throw new InvalidFoodError([
        { path: `ingredients.${String(i)}.grams`, code: 'out_of_range' },
      ]);
  });
  const grams = parts.reduce((sum, p) => sum + p.grams, 0);
  const total = sumNutrients(parts.map((p) => nutrientsOf(p.food, p.grams)));
  const per100 = (v: number) => Math.round((v / grams) * 1000) / 10;
  return {
    ...checkOwnFood({
      name,
      kcal: per100(total.kcal),
      protein: per100(total.protein),
      fat: per100(total.fat),
      carbs: per100(total.carbs),
      measures: [{ key: 'portion', grams: Math.round(grams) }],
    }),
    type: 'dish',
    ingredients: parts.map((p) => ({ foodId: p.food.id, grams: p.grams })),
  };
}

/** What the client sent: the measure keys are checked by core. */
export type OwnFoodDraft = Omit<OwnFoodInput, 'measures' | 'source'> & {
  measures: { key: string; grams: number }[];
  /** Made from a line «примерно» of «Словами» (058): the same name again is the same food. */
  estimate?: boolean;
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
