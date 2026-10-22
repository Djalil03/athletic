/** Kilograms without trailing zeros: 32.5 → "32,5" in ru / kk, "32.5" in en. */
export function formatKg(value: number, locale: string = 'ru'): string {
  const rounded = Math.round(value * 100) / 100;
  return locale === 'en' ? String(rounded) : String(rounded).replace('.', ',');
}

/** "32,5" or "32.5" → 32.5; empty or not a number → NaN. */
export const parseDecimal = (text: string): number =>
  text.trim() === '' ? NaN : Number(text.trim().replace(',', '.'));

/** A day as people say it: "6 окт", "6 Oct". `isoDate` is YYYY-MM-DD (read as UTC). */
export const formatDay = (isoDate: string, locale: string, withYear = false): string =>
  new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: withYear ? 'long' : 'short',
    year: withYear ? 'numeric' : undefined,
    timeZone: 'UTC',
  })
    .format(new Date(`${isoDate}T00:00:00Z`))
    .replace(/\.$/, '');

/** "+12,2" / "−0,9": a plus for growth, a real minus for a drop, no sign for zero. */
export const formatSignedKg = (value: number, locale: string): string =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatKg(Math.abs(value), locale)}`;

/** A month with its year: "янв 2025", "Jan 2025" (axis labels of long histories). */
export const formatMonth = (isoDate: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${isoDate}T00:00:00Z`))
    .replace(/\s?г\.?$/, '');

/** A whole number grouped by thousands: «1 840» in ru / kk, «1,840» in en (kcal, grams). */
export const formatNumber = (value: number, locale: string = 'ru'): string =>
  new Intl.NumberFormat(locale === 'kk' ? 'ru' : locale, { maximumFractionDigits: 0 }).format(
    Math.round(value),
  );
