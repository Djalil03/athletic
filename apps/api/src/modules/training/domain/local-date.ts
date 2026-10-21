import { PerformedOnOutOfRangeError } from './errors.js';

const DAY = 86_400_000;
const shift = (isoDate: string, days: number) =>
  new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

/**
 * The athlete's local date (workouts, body weight) comes from the device. Any time zone is at
 * most a day off UTC, so a date within [UTC today − 2, UTC today + 1] is accepted as is; the
 * extra day back covers a workout logged just after midnight.
 */
export function assertLocalDate(date: string, utcToday: string): void {
  if (date < shift(utcToday, -2) || date > shift(utcToday, 1)) {
    throw new PerformedOnOutOfRangeError();
  }
}
