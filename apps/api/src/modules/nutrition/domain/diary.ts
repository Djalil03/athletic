import {
  checkAmount,
  DEFAULT_MEALS,
  DIARY_LIMITS,
  gramsOf,
  validMealName,
  validMeasureAmount,
  type DefaultMeal,
  type MeasureKey,
  type Nutrients,
} from '@athletic/core';
import type { FieldError, Id } from '../../../shared/kernel/index.js';
import {
  AmountTooLargeError,
  DateOutOfRangeError,
  InvalidAmountError,
  InvalidMealsError,
  TooManyMealsError,
} from './errors.js';
import type { Food } from './food.js';

/** A meal of the athlete's diary (task 042): a default one by key until renamed. */
export interface Meal {
  id: Id;
  key: DefaultMeal | null;
  name: string | null;
  position: number;
  hidden: boolean;
}

/** An entry of the diary: the nutrients are a snapshot, the food may change later (SPEC 8). */
export interface FoodEntry {
  id: Id;
  date: string;
  mealId: Id;
  foodId: Id;
  grams: number;
  /** As entered, to show «2 штуки»; null when entered in grams. */
  measureKey: MeasureKey | null;
  measureAmount: number | null;
  nutrients: Nutrients;
  clientId: string;
  copiedFrom: Id | null;
}

/** «150 г», or so many of the food's measure: «1 порция», «2 штуки». */
export type EntryAmount = { grams: number } | { measureKey: string; amount: number };

export interface ResolvedAmount {
  grams: number;
  measureKey: MeasureKey | null;
  measureAmount: number | null;
}

/**
 * The grams of an amount by the food's measures; over 3 kg needs `confirm` (SPEC 8):
 * 400 invalid_amount or amount_too_large otherwise.
 */
export function resolveAmount(food: Food, amount: EntryAmount, confirm: boolean): ResolvedAmount {
  let resolved: ResolvedAmount;
  if ('grams' in amount) {
    resolved = { grams: Math.round(amount.grams * 10) / 10, measureKey: null, measureAmount: null };
  } else {
    const measure = food.measures.find((m) => m.key === amount.measureKey);
    if (!measure || !validMeasureAmount(amount.amount)) throw new InvalidAmountError();
    resolved = {
      grams: gramsOf({ measure, count: amount.amount }),
      measureKey: measure.key,
      measureAmount: amount.amount,
    };
  }
  const error = checkAmount(resolved.grams, confirm);
  if (error === 'invalid_amount') throw new InvalidAmountError();
  if (error === 'amount_too_large') throw new AmountTooLargeError(resolved.grams);
  return resolved;
}

/** The meals of a new diary: breakfast, lunch, dinner, a snack (SPEC nutrition decision 2). */
export const defaultMeals = (): Omit<Meal, 'id'>[] =>
  DEFAULT_MEALS.map((key, position) => ({ key, name: null, position, hidden: false }));

/** A meal of PUT /meals: an existing one by id (renamed or not) or a new one by name. */
export interface MealDraft {
  id?: Id;
  name?: string | null;
}

export interface MealsPlan {
  /** In the order shown; id null = a new meal. */
  shown: { id: Id | null; key: DefaultMeal | null; name: string | null }[];
  /** Left out of the list: deleted, or hidden when entries point at them (the repository). */
  removed: Id[];
}

/**
 * The meals as the athlete lays them out: every shown one in order, at most 8 (400
 * too_many_meals), each with a name or a default key (400 invalid_meals with the fields).
 */
export function planMeals(current: readonly Meal[], drafts: readonly MealDraft[]): MealsPlan {
  if (drafts.length > DIARY_LIMITS.meals) throw new TooManyMealsError();
  const errors: FieldError[] = [];
  if (!drafts.length) errors.push({ path: 'meals', code: 'required' });
  const byId = new Map(current.map((m) => [m.id, m]));
  const seen = new Set<Id>();
  const shown = drafts.map((d, i) => {
    const was = d.id ? byId.get(d.id) : undefined;
    if (d.id && (!was || seen.has(d.id)))
      errors.push({ path: `meals.${String(i)}.id`, code: 'unknown' });
    if (d.id) seen.add(d.id);
    const name = d.name === undefined ? (was?.name ?? null) : d.name?.trim() || null;
    const key = was?.key ?? null;
    if (name !== null ? !validMealName(name) : key === null)
      errors.push({ path: `meals.${String(i)}.name`, code: 'required' });
    return { id: was?.id ?? null, key, name };
  });
  if (errors.length) throw new InvalidMealsError(errors);
  return { shown, removed: current.filter((m) => !m.hidden && !seen.has(m.id)).map((m) => m.id) };
}

const DAY = 86_400_000;
export const shift = (isoDate: string, days: number) =>
  new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

/**
 * Local dates the diary takes (SPEC nutrition 8): nothing past tomorrow; entries are written up
 * to 30 days back (a forgotten meal is added later), days are read as far back as they go.
 */
export const DIARY_WINDOW = { writeDaysBack: 30, daysAhead: 1, historyDays: 366 };

export function assertDiaryDate(date: string, utcToday: string, write: boolean): void {
  // A real day: 2026-02-30 is rolled over by Date, so it is compared back.
  const parsed = Date.parse(`${date}T00:00:00Z`);
  const valid = !Number.isNaN(parsed) && new Date(parsed).toISOString().slice(0, 10) === date;
  if (
    !valid ||
    date > shift(utcToday, DIARY_WINDOW.daysAhead) ||
    (write && date < shift(utcToday, -DIARY_WINDOW.writeDaysBack - 1))
  )
    throw new DateOutOfRangeError();
}

/** A range of days for the chart: from ≤ to, at most a year. */
export function assertHistoryRange(from: string, to: string, utcToday: string): void {
  assertDiaryDate(from, utcToday, false);
  assertDiaryDate(to, utcToday, false);
  if (from > to || shift(from, DIARY_WINDOW.historyDays) < to) throw new DateOutOfRangeError();
}

/** The amount of a request: `grams`, or `measureKey` with `amount` — one of the two. */
export function amountOf(input: {
  grams?: number;
  measureKey?: string;
  amount?: number;
}): EntryAmount {
  const byGrams = input.grams !== undefined;
  const byMeasure = input.measureKey !== undefined || input.amount !== undefined;
  if (byGrams && !byMeasure) return { grams: input.grams! };
  if (!byGrams && input.measureKey !== undefined && input.amount !== undefined)
    return { measureKey: input.measureKey, amount: input.amount };
  throw new InvalidAmountError();
}
