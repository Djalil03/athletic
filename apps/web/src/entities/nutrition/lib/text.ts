import type { TFunction } from 'i18next';
import type { EntryDto, MealDto, NutrientsDto } from '@/shared/api';
import { formatKg, formatNumber } from '@/shared/lib';

/** A meal's name: its own, or the default one translated («Завтрак»). */
export const mealTitle = (meal: Pick<MealDto, 'key' | 'name'>, t: TFunction): string =>
  meal.name ?? (meal.key ? t(`nutrition.meals.${meal.key}`) : '');

/** How much of a food: «1 порция · 300 г», «1,5 порции · 450 г» or «150 г». */
export function amountText(
  e: Pick<EntryDto, 'grams' | 'measureKey' | 'measureAmount'>,
  t: TFunction,
  locale: string,
): string {
  const grams = formatKg(e.grams, locale);
  if (!e.measureKey || e.measureAmount == null) return t('nutrition.gramsOnly', { grams });
  const unit = t(`nutrition.measure.${e.measureKey}`, { count: e.measureAmount });
  return t('nutrition.entryLine', {
    amount: `${formatKg(e.measureAmount, locale)} ${unit}`,
    grams,
  });
}

/** One line of a meal or a day: «640 ккал · Б 42 · Ж 18 · У 70». */
export const macrosText = (n: NutrientsDto, t: TFunction, locale: string): string =>
  [
    `${formatNumber(n.kcal, locale)} ${t('nutrition.kcal')}`,
    `${t('nutrition.shortProtein')} ${formatNumber(n.protein, locale)}`,
    `${t('nutrition.shortFat')} ${formatNumber(n.fat, locale)}`,
    `${t('nutrition.shortCarbs')} ${formatNumber(n.carbs, locale)}`,
  ].join(' · ');

export const MACROS = ['protein', 'fat', 'carbs'] as const;
export type Macro = (typeof MACROS)[number];

/**
 * The colour of each nutrient (task 043): kcal the screen's accent, the macros on the phase
 * tokens. As dots and bars only — small text in them does not pass 4.5:1.
 */
export const NUTRIENT_COLOR = {
  kcal: { stroke: 'stroke-accent', bg: 'bg-accent' },
  protein: { stroke: 'stroke-phase-accumulation', bg: 'bg-phase-accumulation' },
  fat: { stroke: 'stroke-phase-intensification', bg: 'bg-phase-intensification' },
  carbs: { stroke: 'stroke-phase-deload', bg: 'bg-phase-deload' },
} as const;

/** The targets in one line, large after the questionnaire: «2 650 ккал · Б 160 · Ж 72 · У 340». */
export const targetsText = (n: NutrientsDto, t: TFunction, locale: string): string =>
  t('nutrition.profile.targetsLine', {
    kcal: formatNumber(n.kcal, locale),
    protein: formatNumber(n.protein, locale),
    fat: formatNumber(n.fat, locale),
    carbs: formatNumber(n.carbs, locale),
  });
