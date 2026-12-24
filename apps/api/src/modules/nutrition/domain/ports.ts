import type { Locale, Nutrients } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { AdminFoodFilter, AdminFoodInput } from './admin-food.js';
import type { Food, FoodSearch, FoodTranslation, OwnFoodInput } from './food.js';
import type { FoodEntry, Meal, MealsPlan } from './diary.js';
import type { FoodPin } from './frequent.js';
import type { MealItem } from './meal-parse.js';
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
  /** One's own «примерно» food of this name, case and «ё» aside (058); null with none. */
  findOwnEstimate(userId: Id, name: string): Promise<Food | null>;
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
   * The food visible to the user whose name or alias is closest to this one (the user's
   * language, then Russian), and how close (task 055); null with nothing near.
   */
  bestMatch(
    userId: Id,
    locale: Locale,
    name: string,
  ): Promise<{ food: Food; similarity: number; exact: boolean } | null>;
  /**
   * Our base as the idea may take it (task 057): read-through products with a real serving (a
   * measure of 100 g or more), raw meat and fish left out.
   */
  ideaBase(): Promise<Food[]>;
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

/** The foods as the admin area sees them (task 045): every source, hidden ones too. */
export interface AdminFoodRepository {
  list(filter: AdminFoodFilter): Promise<{ foods: Food[]; more: boolean; total: number }>;
  find(id: Id): Promise<Food | null>;
  /** A food of our own base (source athletic). */
  create(input: AdminFoodInput): Promise<Id>;
  /** Everything replaced; the edit time keeps it from the next Open Food Facts import. */
  replace(id: Id, input: AdminFoodInput, expected?: Date): Promise<void>;
  setTranslation(id: Id, translation: FoodTranslation): Promise<void>;
  delete(id: Id): Promise<void>;
  /** An athlete's own food becomes one of our base; its names wait for the read-through. */
  publish(id: Id): Promise<void>;
  /** Diary entries (anyone's) pointing at it. */
  entries(id: Id): Promise<number>;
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
  /** The entries of one meal from a date on, newest first (task 054). */
  mealEntriesSince(userId: Id, mealId: Id, from: string): Promise<FoodEntry[]>;
  /** The last entry of each of these foods, in any meal, at any time. */
  latestEntries(userId: Id, foodIds: readonly Id[]): Promise<Map<Id, FoodEntry>>;
  /** The foods written most from a date on, any meal (task 057). */
  topFoods(userId: Id, from: string, limit: number): Promise<Id[]>;
}

/**
 * A model that reads a meal in words (task 055, SPEC app-v2 N5): Groq, OpenRouter or Gemini.
 * Throws on anything but a good answer (an error, a timeout, not the JSON asked for).
 */
export interface MealParser {
  readonly provider: string;
  parse(text: string, locale: Locale): Promise<MealItem[]>;
}

/** How often the model may be asked (SPEC app-v2 N5): per user and day, for everyone per minute. */
export interface AiLimits {
  /**
   * Counts one more reading on both counters, or on none: false — over either limit (then it is
   * the basic reading), and the other one is not spent (task 058).
   */
  take(userId: Id, day: string, minute: string): Promise<boolean>;
}

/** «Идея под остаток» closed for a day (task 057). */
export interface IdeaDismissals {
  dismissed(userId: Id, date: string): Promise<boolean>;
  dismiss(userId: Id, date: string): Promise<void>;
}

/** «Частое» pinned by hand (task 054). */
export interface FoodPinRepository {
  pins(userId: Id, mealId: Id): Promise<FoodPin[]>;
  /** At the end; a food pinned already keeps its pin and place. */
  add(userId: Id, mealId: Id, foodId: Id): Promise<FoodPin>;
  /** false: no such pin of the athlete. */
  remove(userId: Id, id: Id): Promise<boolean>;
}

/** Glasses of water a day (task 052). */
export interface WaterRepository {
  /** null: nothing written for that day. */
  glassesOn(userId: Id, date: string): Promise<number | null>;
  /** Inserts or replaces the day's glasses. */
  save(userId: Id, date: string, glasses: number): Promise<void>;
}

/** One's own water goal lives with the profile (identity, users.water_goal_ml). */
export interface WaterGoalReader {
  /** ml a day; null — by body weight. */
  ownGoalMl(userId: Id): Promise<number | null>;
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
export const ADMIN_FOOD_REPOSITORY = Symbol('AdminFoodRepository');
export const WATER_REPOSITORY = Symbol('WaterRepository');
export const FOOD_PIN_REPOSITORY = Symbol('FoodPinRepository');
export const MEAL_PARSER = Symbol('MealParser');
export const AI_LIMITS = Symbol('AiLimits');
export const IDEA_DISMISSALS = Symbol('IdeaDismissals');
export const WATER_GOAL_READER = Symbol('WaterGoalReader');
