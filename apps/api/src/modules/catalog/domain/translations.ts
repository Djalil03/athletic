import { DEFAULT_LOCALE, LOCALES } from '@athletic/core';
import type { FieldError } from '../../../shared/kernel/index.js';

/** One language's texts of a catalogue item: `name` plus optional ones (technique, description). */
export interface TranslationRow {
  locale: string;
  name: string;
}

const filled = (v: unknown) => typeof v === 'string' && v.trim() !== '';

/**
 * Russian is required (it is the fallback); every other language is optional, but a language with
 * any text needs its name. Errors point at `<prefix>name.<locale>` so the form can show them there.
 */
export function checkTranslations(rows: readonly TranslationRow[], prefix = ''): FieldError[] {
  const errors: FieldError[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (!(LOCALES as readonly string[]).includes(row.locale) || seen.has(row.locale)) {
      errors.push({ path: `${prefix}translations`, code: 'duplicate_locale' });
      continue;
    }
    seen.add(row.locale);
    const anyText = Object.entries(row as object).some(([k, v]) => k !== 'locale' && filled(v));
    if (anyText && !filled(row.name))
      errors.push({ path: `${prefix}name.${row.locale}`, code: 'required' });
  }
  const ru = rows.find((r) => r.locale === DEFAULT_LOCALE);
  const ruPath = `${prefix}name.${DEFAULT_LOCALE}`;
  if ((!ru || !filled(ru.name)) && !errors.some((e) => e.path === ruPath))
    errors.push({ path: ruPath, code: 'required' });
  return errors;
}

/** Trimmed texts, empty optional ones as null; languages left blank are dropped (= no translation). */
export function cleanTranslations<T extends TranslationRow>(rows: readonly T[]): T[] {
  return rows
    .map((row) => {
      const out = { ...row } as Record<string, unknown>;
      for (const [k, v] of Object.entries(row as object)) {
        if (k !== 'locale' && typeof v === 'string')
          out[k] = v.trim() || (k === 'name' ? '' : null);
      }
      return out as unknown as T;
    })
    .filter((row) => row.name !== '');
}
