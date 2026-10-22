import type { Locale } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { Food, FoodSearch, OwnFoodInput } from './food.js';
import type { BodyWeight, NutritionProfile } from './nutrition-profile.js';

export interface NutritionProfileRepository {
  find(userId: Id): Promise<NutritionProfile | null>;
  /** Inserts or replaces the athlete's profile. */
  save(profile: NutritionProfile): Promise<void>;
}

/** Body weight lives with training (body_metrics); this module reads it through this port. */
export interface BodyWeightReader {
  latestOn(userId: Id, date: string): Promise<BodyWeight | null>;
}

/** Foods: our own base, Open Food Facts (041) and the athletes' own (task 040). */
export interface FoodRepository {
  /**
   * Visible to the user (shared or theirs, not hidden), in the order of SPEC nutrition 6: mine,
   * our base with the read-through ones first, Open Food Facts; within each the closer match.
   */
  search(userId: Id, locale: Locale, q: FoodSearch): Promise<{ foods: Food[]; more: boolean }>;
  findVisible(userId: Id, id: Id): Promise<Food | null>;
  findOwn(userId: Id, id: Id): Promise<Food | null>;
  /** An own food has one name, in the language it was written in. */
  createOwn(userId: Id, locale: Locale, input: OwnFoodInput): Promise<Id>;
  updateOwn(id: Id, locale: Locale, input: OwnFoodInput): Promise<void>;
  deleteOwn(id: Id): Promise<void>;
}

export const NUTRITION_PROFILE_REPOSITORY = Symbol('NutritionProfileRepository');
export const BODY_WEIGHT_READER = Symbol('BodyWeightReader');
export const FOOD_REPOSITORY = Symbol('FoodRepository');
