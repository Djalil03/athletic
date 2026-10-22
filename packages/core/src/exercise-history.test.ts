import { describe, expect, it } from 'vitest';
import { exerciseHistory } from './exercise-history';
import { estimateOneRepMax } from './strength';

const set = (load: number, reps: number, body = 0) => ({ load, totalLoad: load + body, reps });

describe('exerciseHistory (task 025)', () => {
  it('nothing done yet', () => {
    expect(exerciseHistory([])).toEqual({ last: null, bestOneRepMax: null, points: [] });
  });

  it('the last time is the newest workout; the best 1RM is over every set, from the total load', () => {
    const h = exerciseHistory([
      { performedOn: '2026-10-14', sets: [set(22.5, 7, 80), set(22.5, 6, 80)] },
      { performedOn: '2026-10-01', sets: [set(30, 3, 80)] },
      { performedOn: '2026-10-07', sets: [set(20, 8, 80)] },
    ]);
    expect(h.last?.performedOn).toBe('2026-10-14');
    expect(h.bestOneRepMax).toBeCloseTo(
      Math.max(estimateOneRepMax(110, 3), estimateOneRepMax(102.5, 7), estimateOneRepMax(100, 8)),
    );
    expect(h.points.map((p) => p.performedOn)).toEqual(['2026-10-01', '2026-10-07', '2026-10-14']);
  });

  it('keeps the last 30 points; sets beyond the formula (0 or 21+ reps) give none', () => {
    const many = Array.from({ length: 35 }, (_, i) => ({
      performedOn: `2026-01-${String(i + 1).padStart(2, '0')}`,
      sets: [set(100, 5)],
    }));
    expect(exerciseHistory(many).points).toHaveLength(30);
    expect(exerciseHistory(many).points[0]?.performedOn).toBe('2026-01-06');
    const odd = exerciseHistory([{ performedOn: '2026-10-01', sets: [set(0, 25)] }]);
    expect(odd).toMatchObject({ bestOneRepMax: null, points: [] });
    expect(odd.last?.sets).toHaveLength(1);
  });
});
