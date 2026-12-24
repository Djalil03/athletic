import { describe, expect, it } from 'vitest';
import { formatDateTime, formatDay, formatMonth, formatMonthName, formatWeekday } from './format';

describe('dates in Kazakh (task 066): own names, never «M12 23»', () => {
  it('a day, with and without the year', () => {
    expect(formatDay('2026-12-23', 'kk')).toBe('23 жел');
    expect(formatDay('2026-12-23', 'kk', true)).toBe('23 желтоқсан 2026');
    expect(formatDay('2026-03-01', 'kk')).toBe('1 нау');
  });

  it('every month has its name; none is a number or a latin letter', () => {
    for (let m = 1; m <= 12; m++) {
      const iso = `2026-${String(m).padStart(2, '0')}-05`;
      for (const text of [
        formatDay(iso, 'kk'),
        formatDay(iso, 'kk', true),
        formatMonth(iso, 'kk'),
        formatMonthName(iso, 'kk'),
      ])
        expect(text).not.toMatch(/M\d|undefined/);
      expect(formatMonthName(iso, 'kk')).toMatch(/^[а-яәғқңөұүһіё]+$/);
    }
  });

  it('a month with its year, the weekday from Monday', () => {
    expect(formatMonth('2025-01-15', 'kk')).toBe('қаң 2025');
    expect(formatWeekday('2026-12-21', 'kk')).toBe('дс');
    expect(formatWeekday('2026-12-27', 'kk')).toBe('жс');
  });

  it('a moment: the day and the clock', () => {
    expect(formatDateTime('2026-12-25T11:01:00', 'kk')).toBe('25 жел, 11:01');
  });

  it('ru and en are still the browser’s', () => {
    expect(formatDay('2026-12-23', 'ru')).toMatch(/23 дек/);
    expect(formatDay('2026-12-23', 'en')).toMatch(/23 Dec|Dec 23/);
  });
});
