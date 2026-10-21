import { describe, expect, it } from 'vitest';
import { weekStatus } from './index';

// Streetlifting's week: A, B, legs, arm 1, arm 2.
const sessions = ['A', 'B', 'legs', 'arm1', 'arm2'];
const base = { sessions, done: [], skipped: [], firstWorkoutOn: null, today: '2026-10-21' };

describe('weekStatus', () => {
  it('any order: B and A done, legs skipped → next is arm 1', () => {
    const w = weekStatus({ ...base, done: ['B', 'A'], skipped: ['legs'] });
    expect(w.items).toEqual([
      { sessionId: 'A', status: 'done' },
      { sessionId: 'B', status: 'done' },
      { sessionId: 'legs', status: 'skipped' },
      { sessionId: 'arm1', status: 'todo' },
      { sessionId: 'arm2', status: 'todo' },
    ]);
    expect(w.next).toBe('arm1');
    expect(w.complete).toBe(false);
  });

  it('every session done or skipped → complete, nothing next', () => {
    const w = weekStatus({ ...base, done: ['A', 'B', 'legs'], skipped: ['arm1', 'arm2'] });
    expect(w).toMatchObject({ next: null, complete: true, stalled: false });
  });

  it('a logged session is done even if it was also marked skipped', () => {
    const w = weekStatus({ ...base, done: ['A'], skipped: ['A'] });
    expect(w.items[0]).toEqual({ sessionId: 'A', status: 'done' });
  });

  it('stalled 10 days after the first workout of the week, not after 9', () => {
    const open = { ...base, done: ['A'], firstWorkoutOn: '2026-10-11' };
    expect(weekStatus({ ...open, today: '2026-10-21' })).toMatchObject({ stalled: true, days: 10 });
    expect(weekStatus({ ...open, today: '2026-10-20' }).stalled).toBe(false);
    // A closed week is never stalled; nor one not started.
    expect(weekStatus({ ...open, done: sessions, today: '2026-10-30' }).stalled).toBe(false);
    expect(weekStatus({ ...base, today: '2026-10-30' }).stalled).toBe(false);
  });

  it('the threshold can be set', () => {
    const w = weekStatus({
      ...base,
      done: ['A'],
      firstWorkoutOn: '2026-10-18',
      stalledAfterDays: 3,
    });
    expect(w.stalled).toBe(true);
  });
});
