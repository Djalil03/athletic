import { KCAL_PER_G } from './nutrition';

/**
 * Foods and dishes (task 040, SPEC nutrition 6–7): nutrients per 100 g and household measures in
 * grams, from our own base, Open Food Facts or the athlete's own.
 */

export const FOOD_TYPES = ['product', 'dish'] as const;
export type FoodType = (typeof FOOD_TYPES)[number];

/** estimate — one's own food made from the model's «примерно» (task 058), until corrected. */
export const FOOD_SOURCES = ['athletic', 'off', 'user', 'estimate'] as const;
export type FoodSource = (typeof FOOD_SOURCES)[number];

/** «1 порция», «1 штука», «1 ст. ложка», «1 ч. ложка», «1 стакан», «1 упаковка», «1 ломтик». */
export const MEASURE_KEYS = ['portion', 'piece', 'tbsp', 'tsp', 'cup', 'pack', 'slice'] as const;
export type MeasureKey = (typeof MEASURE_KEYS)[number];

export interface Measure {
  key: MeasureKey;
  grams: number;
}

/** kcal and grams of protein, fat and carbohydrates in 100 g. */
export interface Per100 {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

export const FOOD_LIMITS = {
  kcal: [0, 900],
  grams: [0, 100],
  measureGrams: [1, 3000],
  name: 120,
} as const;

/** How far the label's kcal may be from 4·P + 4·C + 9·F before it is flagged (not refused). */
export const KCAL_TOLERANCE = { share: 0.15, absolute: 10 } as const;

/** kcal worked out from the macros. */
export const kcalOfMacros = (f: Per100) =>
  KCAL_PER_G.protein * f.protein + KCAL_PER_G.carbs * f.carbs + KCAL_PER_G.fat * f.fat;

/**
 * The macros do not add up to the kcal (±15 %, at least ±10 kcal for very light foods): a
 * warning in the seed and the admin area, never an error — a label may count fibre or alcohol.
 */
export function kcalMismatch(f: Per100): boolean {
  const diff = Math.abs(kcalOfMacros(f) - f.kcal);
  return diff > Math.max(KCAL_TOLERANCE.absolute, f.kcal * KCAL_TOLERANCE.share);
}

export interface FoodInput extends Per100 {
  name: string;
  measures: readonly { key: string; grams: number }[];
}

const inRange = (v: number, [min, max]: readonly [number, number]) =>
  Number.isFinite(v) && v >= min && v <= max;

/** `path:code` errors of a food, as the API and the form check it. */
export function validateFood(f: FoodInput): string[] {
  const errors: string[] = [];
  const name = f.name.trim();
  if (!name) errors.push('name:required');
  else if (name.length > FOOD_LIMITS.name) errors.push('name:too_long');
  if (!inRange(f.kcal, FOOD_LIMITS.kcal)) errors.push('kcal:out_of_range');
  for (const k of ['protein', 'fat', 'carbs'] as const)
    if (!inRange(f[k], FOOD_LIMITS.grams)) errors.push(`${k}:out_of_range`);
  if (f.protein + f.fat + f.carbs > 100) errors.push('carbs:over_100');
  const seen = new Set<string>();
  f.measures.forEach((m, i) => {
    if (!(MEASURE_KEYS as readonly string[]).includes(m.key))
      errors.push(`measures.${String(i)}.key:invalid`);
    else if (seen.has(m.key)) errors.push(`measures.${String(i)}.key:duplicate`);
    seen.add(m.key);
    if (!inRange(m.grams, FOOD_LIMITS.measureGrams))
      errors.push(`measures.${String(i)}.grams:out_of_range`);
  });
  return errors;
}

/** Grams of an amount: «150 г», or «2 штуки» by the measure. */
export function gramsOf(amount: { grams: number } | { measure: Measure; count: number }): number {
  return 'grams' in amount
    ? amount.grams
    : Math.round(amount.measure.grams * amount.count * 10) / 10;
}

const UNIT_GRAMS: Record<string, number> = {
  g: 1,
  gr: 1,
  г: 1,
  гр: 1,
  kg: 1000,
  кг: 1000,
  // Liquids at 1 g per ml: close enough for a pack of milk or kefir.
  ml: 1,
  мл: 1,
  cl: 10,
  l: 1000,
  л: 1000,
};

/**
 * Grams in a pack from a label's quantity (Open Food Facts `quantity`, task 041): «500 g»,
 * «0,9 л», «400 g ℮», «6 x 30 г» (the whole pack). null when it does not read as a weight or a
 * volume.
 */
export function packGrams(quantity: string | null | undefined): number | null {
  if (!quantity) return null;
  // The ℮ after the unit is the EU «estimated» mark, written as «e» too.
  const m =
    /^\s*(?:(\d+)\s*[x×х*]\s*)?(\d+(?:[.,]\d+)?)\s*([a-zа-я]+)\.?(?:\s*[e℮])?\s*(?:\(|$)/i.exec(
      quantity.toLowerCase(),
    );
  if (!m) return null;
  const [, count, amount = '', unit = ''] = m;
  const per = UNIT_GRAMS[unit];
  if (per === undefined) return null;
  const grams =
    Math.round(Number(amount.replace(',', '.')) * per * (count ? Number(count) : 1) * 10) / 10;
  const [min, max] = FOOD_LIMITS.measureGrams;
  return grams >= min && grams <= max ? grams : null;
}
