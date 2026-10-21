import type { Locale } from '@athletic/core';
import { pickText, textOf } from '@/shared/lib';

/** Name of an exercise from its translation rows in the UI language (fallback: Russian, slug). */
export const exerciseName = (
  e: { slug: string; translations: { locale: string; name: string }[] },
  locale: Locale,
): string => pickText(textOf(e.translations, 'name'), locale) || e.slug;
