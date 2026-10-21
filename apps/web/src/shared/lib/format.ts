/** Kilograms without trailing zeros: 32.5 → "32,5" in ru / kk, "32.5" in en. */
export function formatKg(value: number, locale: string = 'ru'): string {
  const rounded = Math.round(value * 100) / 100;
  return locale === 'en' ? String(rounded) : String(rounded).replace('.', ',');
}

/** "32,5" or "32.5" → 32.5; empty or not a number → NaN. */
export const parseDecimal = (text: string): number =>
  text.trim() === '' ? NaN : Number(text.trim().replace(',', '.'));
