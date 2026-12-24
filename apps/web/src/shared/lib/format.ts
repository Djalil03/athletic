/** Kilograms without trailing zeros: 32.5 → "32,5" in ru / kk, "32.5" in en. */
export function formatKg(value: number, locale: string = 'ru'): string {
  const rounded = Math.round(value * 100) / 100;
  return locale === 'en' ? String(rounded) : String(rounded).replace('.', ',');
}

/** "32,5" or "32.5" → 32.5; empty or not a number → NaN. */
export const parseDecimal = (text: string): number =>
  text.trim() === '' ? NaN : Number(text.trim().replace(',', '.'));

/**
 * Kazakh names of months and days (task 066): a browser without the `kk` data prints «M12 23», so
 * they are written here and `Intl` is not asked for them. Indexed by the month (0–11) and by the
 * weekday from Monday (0–6).
 */
const KK = {
  monthShort: ['қаң', 'ақп', 'нау', 'сәу', 'мам', 'мау', 'шіл', 'там', 'қыр', 'қаз', 'қар', 'жел'],
  monthLong: [
    'қаңтар',
    'ақпан',
    'наурыз',
    'сәуір',
    'мамыр',
    'маусым',
    'шілде',
    'тамыз',
    'қыркүйек',
    'қазан',
    'қараша',
    'желтоқсан',
  ],
  weekdayShort: ['дс', 'сс', 'ср', 'бс', 'жм', 'сб', 'жс'],
  weekdayLong: ['дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі', 'жексенбі'],
} as const;

const utc = (isoDate: string) => new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
const parts = (isoDate: string) => {
  const date = utc(isoDate);
  return {
    day: date.getUTCDate(),
    month: date.getUTCMonth(),
    year: date.getUTCFullYear(),
    weekday: (date.getUTCDay() + 6) % 7,
  };
};

/** A day as people say it: "6 окт", "6 Oct", «6 қаз». `isoDate` is YYYY-MM-DD (read as UTC). */
export const formatDay = (isoDate: string, locale: string, withYear = false): string => {
  if (locale === 'kk') {
    const p = parts(isoDate);
    return withYear
      ? `${String(p.day)} ${KK.monthLong[p.month]} ${String(p.year)}`
      : `${String(p.day)} ${KK.monthShort[p.month]}`;
  }
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: withYear ? 'long' : 'short',
    year: withYear ? 'numeric' : undefined,
    timeZone: 'UTC',
  })
    .format(utc(isoDate))
    .replace(/\.$/, '');
};

/** The weekday, short: «пн», «Mon», «дс». */
export const formatWeekday = (isoDate: string, locale: string): string =>
  locale === 'kk'
    ? KK.weekdayShort[parts(isoDate).weekday]
    : new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
        .format(utc(isoDate))
        .replace(/\.$/, '');

/** The month by its name: «декабрь», «December», «желтоқсан». */
export const formatMonthName = (isoDate: string, locale: string): string =>
  locale === 'kk'
    ? KK.monthLong[parts(isoDate).month]
    : new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(utc(isoDate));

/** "+12,2" / "−0,9": a plus for growth, a real minus for a drop, no sign for zero. */
export const formatSignedKg = (value: number, locale: string): string =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatKg(Math.abs(value), locale)}`;

/** A month with its year: "янв 2025", "Jan 2025", «қаң 2025» (axis labels of long histories). */
export const formatMonth = (isoDate: string, locale: string): string => {
  if (locale === 'kk') {
    const p = parts(isoDate);
    return `${KK.monthShort[p.month]} ${String(p.year)}`;
  }
  return new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(utc(isoDate))
    .replace(/\s?г\.?$/, '');
};

/** A moment (a date and the time): «25 дек, 11:01», the day by formatDay, the time of the clock. */
export const formatDateTime = (iso: string, locale: string): string => {
  const at = new Date(iso);
  const local = `${String(at.getFullYear())}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
  const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  return `${formatDay(local, locale)}, ${time}`;
};

/** A whole number grouped by thousands: «1 840» in ru / kk, «1,840» in en (kcal, grams). */
export const formatNumber = (value: number, locale: string = 'ru'): string =>
  new Intl.NumberFormat(locale === 'kk' ? 'ru' : locale, { maximumFractionDigits: 0 }).format(
    Math.round(value),
  );
