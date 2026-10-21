import { describe, expect, it } from 'vitest';
import { changeOver } from './progress.js';

describe('changeOver', () => {
  const today = '2026-10-21';

  it('counts from the last point before the 30-day window', () => {
    const points = [
      { date: '2026-08-01', value: 100 },
      { date: '2026-09-15', value: 110 },
      { date: '2026-10-10', value: 118 },
    ];
    // 30 days before 21 Oct is 21 Sep: the 15 Sep point is the base.
    expect(changeOver(points, 121, today)).toEqual({ since: '2026-09-15', kg: 11, percent: 0.1 });
  });

  it('counts from the first point when the history is younger than the window', () => {
    const points = [
      { date: '2026-10-01', value: 130 },
      { date: '2026-10-15', value: 133.6 },
    ];
    expect(changeOver(points, 133.6, today)).toMatchObject({ since: '2026-10-01', kg: 3.6 });
  });

  it('goes negative after a miss', () => {
    const points = [
      { date: '2026-10-01', value: 150 },
      { date: '2026-10-15', value: 144 },
    ];
    expect(changeOver(points, 144, today)).toMatchObject({ kg: -6, percent: -0.04 });
  });

  it('is null with fewer than two points', () => {
    expect(changeOver([{ date: '2026-10-01', value: 100 }], 100, today)).toBeNull();
    expect(changeOver([], 100, today)).toBeNull();
  });
});
