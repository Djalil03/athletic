const pad = (n: number) => String(n).padStart(2, '0');

/**
 * The device's calendar date, YYYY-MM-DD: the day a workout or a weighing belongs to. Not
 * toISOString(), which is UTC — in Astana a workout before 05:00 would land on yesterday.
 */
export const localIsoDate = (at: Date = new Date()): string =>
  `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
