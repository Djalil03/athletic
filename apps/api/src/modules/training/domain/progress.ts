/** Progress figures the screen shows; computed here so web and Flutter get the same numbers. */

export interface DatedValue {
  /** ISO date, YYYY-MM-DD. */
  date: string;
  value: number;
}

export interface Change {
  /** The date the change is counted from. */
  since: string;
  kg: number;
  /** Share of the starting value (0.05 = +5 %). */
  percent: number;
}

const addDays = (isoDate: string, days: number): string => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * How much a value moved over the last `days`: from the last point on or before the start of the
 * window (or the first point, if the whole history is younger) to `current`. Null with nothing
 * to compare against.
 */
export function changeOver(
  points: readonly DatedValue[],
  current: number,
  today: string,
  days = 30,
): Change | null {
  if (points.length < 2) return null;
  const start = addDays(today, -days);
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const before = sorted.filter((p) => p.date <= start);
  const base = before.at(-1) ?? sorted[0];
  if (base.value <= 0) return null;
  return {
    since: base.date,
    kg: round1(current - base.value),
    percent: Math.round(((current - base.value) / base.value) * 1000) / 1000,
  };
}
