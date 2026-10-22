import {
  FOOD_LIMITS,
  LOCALES,
  validateFood,
  type FoodSource,
  type FoodType,
  type Locale,
  type Measure,
} from '@athletic/core';
import type { FieldError } from '../../../shared/kernel/index.js';
import { InvalidFoodError } from './errors.js';
import type { FoodTranslation } from './food.js';

/**
 * A food as the admin area edits it (task 045): the values per 100 g, the measures, and its
 * names in ru / kk / en with what else it is called and whether it was read through.
 */
export interface AdminFoodDraft {
  type: FoodType;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  measures: { key: string; grams: number }[];
  translations: { locale: string; name: string; aliases: string[]; status: string }[];
  hidden: boolean;
}

export interface AdminFoodInput extends Omit<AdminFoodDraft, 'measures' | 'translations'> {
  measures: Measure[];
  translations: FoodTranslation[];
}

/** The filters of the admin list (task 045). */
export interface AdminFoodFilter {
  query: string | null;
  type: FoodType | null;
  source: FoodSource | null;
  /** machine: some translation (of `locale`, if given) is not read through yet. */
  status: 'machine' | 'reviewed' | null;
  locale: Locale | null;
  /** The kcal do not match the macros (core kcalMismatch). */
  mismatch: boolean;
  offset: number;
  limit: number;
}

export const ADMIN_FOOD_LIMITS = { aliases: 20, alias: 60, limit: 50, maxLimit: 200 };

/**
 * The draft as stored, or 400 invalid_food with the fields: the values as for any food (core),
 * a Russian name (the fallback of every language), names and aliases within their lengths.
 */
export function checkAdminFood(d: AdminFoodDraft): AdminFoodInput {
  const errors: FieldError[] = [];
  const ru = d.translations.find((t) => t.locale === 'ru');
  for (const e of validateFood({ ...d, name: ru?.name ?? '' })) {
    const [path = '', code = ''] = e.split(':');
    errors.push({ path: path === 'name' ? 'name.ru' : path, code });
  }
  const seen = new Set<string>();
  const translations: FoodTranslation[] = [];
  for (const t of d.translations) {
    if (!(LOCALES as readonly string[]).includes(t.locale) || seen.has(t.locale)) {
      errors.push({ path: `name.${t.locale}`, code: 'duplicate_locale' });
      continue;
    }
    seen.add(t.locale);
    const name = t.name.trim();
    const aliases = [
      ...new Set(t.aliases.map((a) => a.trim().toLocaleLowerCase()).filter(Boolean)),
    ];
    if (name.length > FOOD_LIMITS.name) errors.push({ path: `name.${t.locale}`, code: 'too_long' });
    if (
      aliases.length > ADMIN_FOOD_LIMITS.aliases ||
      aliases.some((a) => a.length > ADMIN_FOOD_LIMITS.alias)
    )
      errors.push({ path: `aliases.${t.locale}`, code: 'too_long' });
    if (t.status !== 'machine' && t.status !== 'reviewed')
      errors.push({ path: `status.${t.locale}`, code: 'invalid' });
    // An empty name is no translation: the language shows the Russian one.
    if (name)
      translations.push({
        locale: t.locale as Locale,
        name,
        aliases,
        status: t.status as FoodTranslation['status'],
      });
  }
  if (errors.length) throw new InvalidFoodError(errors);
  return { ...d, measures: d.measures as Measure[], translations };
}
