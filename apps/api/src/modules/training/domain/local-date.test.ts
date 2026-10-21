import { describe, expect, it } from 'vitest';
import { assertLocalDate } from './local-date.js';

describe('assertLocalDate', () => {
  const today = '2026-10-21';

  it('accepts from two days back to one day ahead', () => {
    for (const d of ['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22']) {
      expect(() => assertLocalDate(d, today)).not.toThrow();
    }
  });

  it('refuses anything further', () => {
    for (const d of ['2026-10-18', '2026-10-23', '2025-10-21']) {
      expect(() => assertLocalDate(d, today)).toThrow('performed_on_out_of_range');
    }
  });

  it('works across month and year ends', () => {
    expect(() => assertLocalDate('2026-12-30', '2027-01-01')).not.toThrow();
    expect(() => assertLocalDate('2027-01-01', '2026-12-31')).not.toThrow();
  });
});
