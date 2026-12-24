import {
  basicParse,
  MEAL_UNITS,
  nutrientsOf,
  type FoodForm,
  type MealUnit,
  type MeasureKey,
  type Per100,
} from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { Food } from './food.js';

/** Reading a meal in words (task 055, SPEC app-v2 N4). */
export const MEAL_PARSE = {
  maxText: 300,
  /** A base food matches a name from this similarity on. */
  matchSimilarity: 0.45,
  /** …and its first word alike that of the name, from this on (the thing, not «варёная»). */
  headSimilarity: 0.3,
  /** An Open Food Facts product (long, branded names) needs this much to stand for a word. */
  offSimilarity: 0.7,
  /** More than this on one line asks to be confirmed (as an entry, 042). */
  confirmGrams: 3000,
  /** Grams of a unit for a food not in the base. */
  estimateGrams: { g: 1, pcs: 100, portion: 250, tbsp: 15, tsp: 5, cup: 250 } as Record<
    MealUnit,
    number
  >,
  /** The amount of a food with nothing known: a 100 g. */
  unknownGrams: 100,
  /**
   * The model's per100 that cannot be food is dropped, the line is «unknown» (task 058): over
   * 900 kcal (pure fat) or 100 g of a macro, macros over 100 g in all, kcal off 4·P + 9·F + 4·C
   * by both more than a quarter and more than 40 kcal.
   */
  per100Limits: { maxKcal: 900, maxMacro: 100, maxMacros: 100, kcalOff: 0.25, kcalOffAbs: 40 },
} as const;

/** One position of the phrase, as the model or the basic reading gives it. */
export interface MealItem {
  /** The words of the phrase it comes from. */
  text: string;
  /** What to look for in the base. */
  name: string;
  amount?: number;
  unit?: MealUnit;
  /** The model guessed the amount (none was said). */
  amountEstimated: boolean;
  /** «большая тарелка» ×1,3 of the usual portion (the basic reading). */
  size?: number;
  /** The model's own estimate, used only for a food not in the base. */
  per100?: Per100;
}

export type ParsedSource = 'base' | 'estimate' | 'unknown';

/** The same food the other way round (task 065): dry for a cooked one, cooked for a dry one. */
export interface ParsedAlternative {
  foodId: Id;
  name: string;
  form: FoodForm;
  /** Its grams for the same phrase: as said, or its own usual portion. */
  grams: number;
  per100: Per100;
}

export interface ParsedFood {
  text: string;
  foodId: Id | null;
  name: string;
  grams: number;
  amount: number | null;
  unit: MealUnit | null;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  source: ParsedSource;
  needsConfirm: boolean;
  /** The amount was not said: the usual portion, «примерно» (056). */
  amountEstimated: boolean;
  /** Dry or cooked, for a food that has both in the base (065). */
  form: FoodForm | null;
  alternative: ParsedAlternative | null;
}

/** A unit of the phrase as a measure of a food. */
const MEASURE_OF: Partial<Record<MealUnit, MeasureKey>> = {
  pcs: 'piece',
  portion: 'portion',
  tbsp: 'tbsp',
  tsp: 'tsp',
  cup: 'cup',
};

/** The usual amount of a food: its portion, else its first measure, else 100 g. */
const typicalGrams = (food: Food) =>
  food.measures.find((m) => m.key === 'portion')?.grams ??
  food.measures[0]?.grams ??
  MEAL_PARSE.unknownGrams;

const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Grams of a base food: grams as said; so many of its measure («3 манты» — 3 pieces); with no
 * such measure or no amount, its usual portion (× the plate size).
 */
export function gramsInBase(food: Food, item: MealItem): number {
  if (item.unit === 'g' && item.amount !== undefined) return item.amount;
  const key = item.unit ? MEASURE_OF[item.unit] : undefined;
  const measure = key ? food.measures.find((m) => m.key === key) : undefined;
  const count = item.amount ?? 1;
  if (measure) return measure.grams * count;
  return typicalGrams(food) * count * (item.size ?? 1);
}

/** Grams of a food not in the base, by the unit said. */
const gramsOutside = (item: MealItem) =>
  item.unit && item.amount !== undefined
    ? item.amount * MEAL_PARSE.estimateGrams[item.unit]
    : MEAL_PARSE.unknownGrams * (item.size ?? 1);

/**
 * A line of the answer: from the base (its name, its values per 100 g) when it matched; the
 * model's estimate («примерно») when not; else unknown — «не нашли».
 */
export function resolveMealItem(
  item: MealItem,
  match: { food: Food; name: string; alternative?: { food: Food; name: string } | null } | null,
): ParsedFood {
  const said = {
    amount: item.amount ?? null,
    unit: item.unit ?? null,
    amountEstimated: item.amountEstimated,
  };
  const line = (grams: number, per100: Per100 | null) => {
    const n = per100 ? nutrientsOf(per100, grams) : { kcal: 0, protein: 0, fat: 0, carbs: 0 };
    return {
      grams: round1(grams),
      kcal: Math.round(n.kcal),
      protein: round1(n.protein),
      fat: round1(n.fat),
      carbs: round1(n.carbs),
      needsConfirm: grams > MEAL_PARSE.confirmGrams,
    };
  };
  if (match) {
    const other = match.alternative;
    const otherForm = other?.food.form;
    return {
      text: item.text,
      foodId: match.food.id,
      name: match.name,
      ...said,
      ...line(gramsInBase(match.food, item), match.food),
      source: 'base',
      form: match.food.form ?? null,
      alternative:
        other && otherForm
          ? {
              foodId: other.food.id,
              name: other.name,
              form: otherForm,
              grams: round1(gramsInBase(other.food, item)),
              per100: {
                kcal: other.food.kcal,
                protein: other.food.protein,
                fat: other.food.fat,
                carbs: other.food.carbs,
              },
            }
          : null,
    };
  }
  return {
    text: item.text,
    foodId: null,
    name: item.name,
    ...said,
    ...line(gramsOutside(item), item.per100 ?? null),
    source: item.per100 ? 'estimate' : 'unknown',
    form: null,
    alternative: null,
  };
}

/** The basic reading (core basicParse): the words are the name; no estimate. */
export const basicItems = (text: string): MealItem[] =>
  basicParse(text).map((p) => ({
    text: p.text,
    name: p.text,
    ...(p.amount !== undefined && { amount: p.amount }),
    ...(p.unit && { unit: p.unit }),
    ...(p.size !== undefined && { size: p.size }),
    amountEstimated: p.amount === undefined,
  }));

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** Values that can be food (058): see `MEAL_PARSE.per100Limits`. */
export function sanePer100({ kcal, protein, fat, carbs }: Per100): boolean {
  const l = MEAL_PARSE.per100Limits;
  if (kcal > l.maxKcal || [protein, fat, carbs].some((m) => m > l.maxMacro)) return false;
  if (protein + fat + carbs > l.maxMacros) return false;
  const off = Math.abs(kcal - (4 * protein + 9 * fat + 4 * carbs));
  return !(off > l.kcalOff * kcal && off > l.kcalOffAbs);
}

const per100Of = (v: unknown): Per100 | undefined => {
  if (typeof v !== 'object' || v === null) return undefined;
  const p = v as Record<string, unknown>;
  const ok = ['kcal', 'protein', 'fat', 'carbs'].every((k) => isNumber(p[k]) && p[k] >= 0);
  if (!ok) return undefined;
  const per100 = {
    kcal: p.kcal as number,
    protein: p.protein as number,
    fat: p.fat as number,
    carbs: p.carbs as number,
  };
  return sanePer100(per100) ? per100 : undefined;
};

/**
 * The model's answer, strictly: `{ items: [{ name, amount, unit, amountEstimated, per100? }] }`.
 * Anything else throws — the caller reads the phrase the basic way then.
 */
export function modelItems(answer: unknown): MealItem[] {
  if (typeof answer !== 'object' || answer === null) throw new Error('not an object');
  const items = (answer as { items?: unknown }).items;
  if (!Array.isArray(items) || items.length === 0 || items.length > 20) throw new Error('no items');
  return items.map((raw) => {
    if (typeof raw !== 'object' || raw === null) throw new Error('bad item');
    const i = raw as Record<string, unknown>;
    const name = typeof i.name === 'string' ? i.name.trim() : '';
    if (!name || name.length > 120) throw new Error('bad name');
    const unit = (MEAL_UNITS as readonly unknown[]).includes(i.unit) ? (i.unit as MealUnit) : 'g';
    const amount = isNumber(i.amount) && i.amount > 0 ? i.amount : undefined;
    const per100 = per100Of(i.per100);
    return {
      text: name,
      name,
      ...(amount !== undefined && { amount, unit }),
      amountEstimated: i.amountEstimated === true || amount === undefined,
      ...(per100 && { per100 }),
    };
  });
}
