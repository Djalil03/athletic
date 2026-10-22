import { FOOD_LIMITS, packGrams, validateFood, type Measure } from '@athletic/core';

/**
 * A product of Open Food Facts as we keep it (task 041, SPEC nutrition 6): the same fields from
 * a line of the export and from an answer of the API, per 100 g.
 */
export interface OffProduct {
  barcode: string;
  /** ru: the Russian name, or the product's own name when there is none. */
  names: { ru: string; kk?: string; en?: string };
  brand: string | null;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  /** «1 упаковка» when the quantity reads as grams. */
  measures: Measure[];
}

/** Why a product is left out: no barcode, no name, no nutrients, or values that cannot be. */
export type OffRejection = 'no_barcode' | 'no_name' | 'no_nutrients' | 'invalid';

export const BARCODE = /^\d{8,14}$/;

/** The export keeps some text HTML-escaped: «ОАО &quot;Тейковский молочный завод&quot;». */
const ENTITIES: Record<string, string> = {
  '&quot;': '"',
  '&#34;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&lt;': '<',
  '&gt;': '>',
  '&nbsp;': ' ',
  '&amp;': '&',
};
const unescape = (s: string) =>
  s.replace(/&(?:quot|#34|#39|apos|lt|gt|nbsp|amp);/g, (e) => ENTITIES[e]);
const text = (v: unknown) =>
  typeof v === 'string' ? unescape(v).trim().slice(0, FOOD_LIMITS.name) : '';
function number(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string' || !v.trim()) return null;
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Our product from the Open Food Facts fields (flat, as in the export: `energy-kcal_100g` next
 * to `product_name_ru`). A product without kcal, protein, fat and carbohydrates is not shown.
 */
export function offProduct(field: (key: string) => unknown): OffProduct | OffRejection {
  const barcode = text(field('code'));
  if (!BARCODE.test(barcode)) return 'no_barcode';
  const [kcal, protein, fat, carbs] = [
    'energy-kcal_100g',
    'proteins_100g',
    'fat_100g',
    'carbohydrates_100g',
  ].map((k) => number(field(k)));
  if (kcal == null || protein == null || fat == null || carbs == null) return 'no_nutrients';
  const ru = text(field('product_name_ru')) || text(field('product_name'));
  if (!ru) return 'no_name';
  const kk = text(field('product_name_kk'));
  const en = text(field('product_name_en'));
  const pack = packGrams(text(field('quantity')));
  const product: OffProduct = {
    barcode,
    names: { ru, ...(kk && kk !== ru ? { kk } : {}), ...(en && en !== ru ? { en } : {}) },
    brand: text(field('brands')).split(',')[0]?.trim() || null,
    kcal: Math.round(kcal),
    protein: round1(protein),
    fat: round1(fat),
    carbs: round1(carbs),
    measures: pack ? [{ key: 'pack', grams: pack }] : [],
  };
  return validateFood({ ...product, name: ru }).length ? 'invalid' : product;
}

/** Requests to Open Food Facts the whole server may make (SPEC nutrition 6, task 041). */
export const OFF_SETTINGS = { requestsPerMinute: 10 };

/** A sliding window: at most `limit` takes in any `windowMs`. */
export class RequestBudget {
  private taken: number[] = [];

  constructor(
    readonly limit: number,
    readonly windowMs: number,
  ) {}

  take(now: number): boolean {
    this.taken = this.taken.filter((t) => now - t < this.windowMs);
    if (this.taken.length >= this.limit) return false;
    this.taken.push(now);
    return true;
  }
}
