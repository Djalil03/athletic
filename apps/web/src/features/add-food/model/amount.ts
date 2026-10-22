import {
  DIARY_LIMITS,
  gramsOf,
  nutrientsOf,
  type MeasureKey,
  type Nutrients,
} from '@athletic/core';
import type { FoodDto, MeasureDto } from '@/shared/api';

/** «Граммы» or so many of one of the food's measures. */
export type AmountMode = 'grams' | 'measure';

export interface AmountState {
  mode: AmountMode;
  /** As typed, «150». */
  grams: string;
  measureKey: MeasureKey | null;
  /** So many of the measure, in halves. */
  count: number;
}

/** The measure a food starts from: a portion, a piece, else the first one it has (task 044). */
export function defaultMeasure(food: Pick<FoodDto, 'measures'>): MeasureDto | null {
  return (
    food.measures.find((m) => m.key === 'portion') ??
    food.measures.find((m) => m.key === 'piece') ??
    food.measures[0] ??
    null
  );
}

/** One of the food's measures, «1 порция», when it has one; else 100 g. */
export function initialAmount(food: Pick<FoodDto, 'measures'>): AmountState {
  const m = defaultMeasure(food);
  return m
    ? { mode: 'measure', grams: String(m.grams), measureKey: m.key, count: 1 }
    : { mode: 'grams', grams: '100', measureKey: null, count: 1 };
}

const parse = (text: string) => (text.trim() === '' ? NaN : Number(text.replace(',', '.')));
const roundHalf = (n: number) => Math.round(n / DIARY_LIMITS.amountStep) * DIARY_LIMITS.amountStep;
const round1 = (n: number) => Math.round(n * 10) / 10;

const measureOf = (food: Pick<FoodDto, 'measures'>, key: MeasureKey | null) =>
  food.measures.find((m) => m.key === key) ?? null;

/** The grams the amount stands for; NaN while the field is not a number. */
export function amountGrams(food: Pick<FoodDto, 'measures'>, a: AmountState): number {
  if (a.mode === 'grams') return parse(a.grams);
  const m = measureOf(food, a.measureKey);
  return m ? gramsOf({ measure: m, count: a.count }) : NaN;
}

/**
 * Another mode keeps the quantity (task 044): 2 pieces of 45 g → «90 г»; 150 g of a 45 g piece →
 * 3,5 pieces, to the nearest half and at least one half.
 */
export function switchMode(
  food: Pick<FoodDto, 'measures'>,
  a: AmountState,
  mode: AmountMode,
): AmountState {
  if (mode === a.mode) return a;
  const grams = amountGrams(food, a);
  if (mode === 'grams')
    return { ...a, mode, grams: Number.isFinite(grams) ? String(round1(grams)) : a.grams };
  const m = measureOf(food, a.measureKey) ?? defaultMeasure(food);
  if (!m) return a;
  const count = Number.isFinite(grams)
    ? Math.min(
        DIARY_LIMITS.maxAmount,
        Math.max(DIARY_LIMITS.amountStep, roundHalf(grams / m.grams)),
      )
    : 1;
  return { ...a, mode, measureKey: m.key, count };
}

/** «= 300 г · 579 ккал · Б 24 · Ж 27 · У 60» — the numbers of it. */
export function preview(
  food: Pick<FoodDto, 'kcal' | 'protein' | 'fat' | 'carbs' | 'measures'>,
  a: AmountState,
): { grams: number; nutrients: Nutrients } | null {
  const grams = amountGrams(food, a);
  if (!Number.isFinite(grams) || grams <= 0) return null;
  return { grams: round1(grams), nutrients: nutrientsOf(food, grams) };
}

/** The body of POST /me/nutrition/entries for the amount. */
export const entryAmount = (a: AmountState, food: Pick<FoodDto, 'measures'>) =>
  a.mode === 'measure' && a.measureKey
    ? { measureKey: a.measureKey, amount: a.count }
    : { grams: round1(amountGrams(food, a)) };
