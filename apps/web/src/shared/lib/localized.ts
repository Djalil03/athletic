import { DEFAULT_LOCALE, LOCALES, type Locale } from '@athletic/core';

/** One text in every language (empty string = not translated). */
export type LocalizedText = Record<Locale, string>;

export const emptyText = (): LocalizedText => ({ ru: '', kk: '', en: '' });

/** API translation rows → one field as LocalizedText. */
export function textOf<T extends { locale: string }>(
  rows: readonly T[],
  field: keyof T,
): LocalizedText {
  const text = emptyText();
  for (const row of rows) {
    const v: unknown = row[field];
    if ((LOCALES as readonly string[]).includes(row.locale) && typeof v === 'string')
      text[row.locale as Locale] = v;
  }
  return text;
}

/** The text in `locale`, else Russian, else any. */
export function pickText(text: LocalizedText, locale: Locale): string {
  return text[locale] || text[DEFAULT_LOCALE] || LOCALES.map((l) => text[l]).find(Boolean) || '';
}
