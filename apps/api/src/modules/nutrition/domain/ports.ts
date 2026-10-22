import type { Locale, Nutrients } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { Food, FoodSearch, OwnFoodInput } from './food.js';
import type { FoodEntry, Meal, MealsPlan } from './diary.js';
import type { OffProduct } from './off-product.js';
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
   * Visible to the user (shared or theirs, not hidden), in the order of SPEC nutrition 6: my
   * recent ones (in the diary of the last 30 days), mine, our base with the read-through ones
   * first, Open Food Facts; within each the closer match.
   */
  search(
    userId: Id,
    locale: Locale,
    q: FoodSearch,
  ): Promise<{ foods: Food[]; recent: Id[]; more: boolean }>;
  findVisible(userId: Id, id: Id): Promise<Food | null>;
  findOwn(userId: Id, id: Id): Promise<Food | null>;
  /** An own food has one name, in the language it was written in. */
  createOwn(userId: Id, locale: Locale, input: OwnFoodInput): Promise<Id>;
  updateOwn(id: Id, locale: Locale, input: OwnFoodInput): Promise<void>;
  /** Out of the search and the card; the diary's entries keep pointing at it. */
  hideOwn(id: Id): Promise<void>;
  deleteOwn(id: Id): Promise<void>;
  byIds(ids: readonly Id[]): Promise<Food[]>;
  /** A shared food (our base or Open Food Facts) with this barcode, not hidden. */
  findByBarcode(barcode: string): Promise<Food | null>;
  /**
   * Inserts the Open Food Facts products or updates them by barcode — except those edited in the
   * admin area since their last import, which are kept as they are.
   */
  saveOff(products: readonly OffProduct[], at: Date): Promise<OffSaveCount>;
}

export interface OffSaveCount {
  inserted: number;
  updated: number;
  /** Edited in the admin area: left alone. */
  kept: number;
}

/** The food diary (task 042): the athlete's meals and entries. */
export interface DiaryRepository {
  /** The athlete's meals in order, hidden ones too; the defaults are made on the first call. */
  meals(userId: Id): Promise<Meal[]>;
  /** Shown ones in the plan's order; removed ones hidden if entries point at them, else gone. */
  saveMeals(userId: Id, plan: MealsPlan): Promise<void>;
  entriesOn(userId: Id, date: string): Promise<FoodEntry[]>;
  entry(userId: Id, id: Id): Promise<FoodEntry | null>;
  /** Written once per clientId: `created: false` hands back the entry already there. */
  addEntry(
    userId: Id,
    entry: Omit<FoodEntry, 'id'>,
  ): Promise<{ entry: FoodEntry; created: boolean }>;
  updateEntry(
    id: Id,
    entry: Omit<FoodEntry, 'id' | 'date' | 'foodId' | 'clientId' | 'copiedFrom'>,
  ): Promise<void>;
  deleteEntry(id: Id): Promise<void>;
  /**
   * The entries of `from` (of one meal or all) copied to `to` with their snapshots; an entry
   * already copied to that date is not copied again. How many were added.
   */
  copyDay(userId: Id, from: string, to: string, mealId: Id | null): Promise<number>;
  /** Totals of the days with entries, ascending. */
  history(userId: Id, from: string, to: string): Promise<{ date: string; total: Nutrients }[]>;
  /** Some entry (anyone's) points at the food. */
  foodUsed(foodId: Id): Promise<boolean>;
}

/** The Open Food Facts API: one product by barcode, its fields flat as in the export. */
export interface OpenFoodFactsApi {
  /** null: no such product. Throws when the API cannot be reached. */
  product(barcode: string): Promise<Record<string, unknown> | null>;
}

export const NUTRITION_PROFILE_REPOSITORY = Symbol('NutritionProfileRepository');
export const BODY_WEIGHT_READER = Symbol('BodyWeightReader');
export const FOOD_REPOSITORY = Symbol('FoodRepository');
export const OPEN_FOOD_FACTS_API = Symbol('OpenFoodFactsApi');
export const DIARY_REPOSITORY = Symbol('DiaryRepository');
