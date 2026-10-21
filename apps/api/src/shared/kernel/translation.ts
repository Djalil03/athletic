import { DEFAULT_LOCALE, type Locale } from '@athletic/core';

/** Requested locale → Russian → whatever exists. */
export function pickTranslation<T extends { locale: string }>(
  rows: readonly T[],
  locale: Locale,
): T | undefined {
  return (
    rows.find((r) => r.locale === locale) ??
    rows.find((r) => r.locale === DEFAULT_LOCALE) ??
    rows[0]
  );
}
