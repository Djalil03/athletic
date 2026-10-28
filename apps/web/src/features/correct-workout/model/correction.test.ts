import { describe, expect, it } from 'vitest';
import type { WorkoutHistoryItemDto } from '@/shared/api';
import { correctionOf, isValidLoad, toEditBody, updateCorrectionSet } from './correction';

const workout: WorkoutHistoryItemDto = {
  id: 'w1',
  kind: 'program',
  performedOn: '2026-10-20',
  notes: 'плечо тянуло',
  editable: true,
  sessionName: 'Турник',
  readiness: 'green',
  block: 1,
  week: 0,
  phase: 'accumulation',
  durationMinutes: null,
  tonnage: 0,
  exercises: [
    {
      exerciseId: 'pull',
      name: 'Подтягивания с отягощением',
      bodyweightLoaded: true,
      sets: [
        { id: 's1', load: 22.5, totalLoad: 102.5, reps: 5, restSeconds: null, kind: 'working' },
        { id: 's2', load: 22.5, totalLoad: 102.5, reps: 5, restSeconds: 130, kind: 'working' },
      ],
      outcome: 'miss',
      missedReps: 2,
      oneRepMaxBefore: 130,
      oneRepMaxAfter: 127.5,
      isPr: false,
    },
  ],
};

describe('correction', () => {
  it('holds the saved sets as the notebook shows them: a comma in ru, the rest kept', () => {
    const c = correctionOf(workout);
    expect(c.notes).toBe('плечо тянуло');
    expect(c.exercises[0].sets).toEqual([
      { id: 's1', load: '22,5', reps: 5, restSeconds: null },
      { id: 's2', load: '22,5', reps: 5, restSeconds: 130 },
    ]);
  });

  it('sends every set by its id with the new values; an empty note clears it', () => {
    let c = correctionOf(workout);
    c = updateCorrectionSet(c, 0, 1, (s) => ({ ...s, reps: 7, load: '25' }));
    expect(toEditBody({ ...c, notes: '  ' })).toEqual({
      sets: [
        { setLogId: 's1', load: 22.5, reps: 5 },
        { setLogId: 's2', load: 25, reps: 7 },
      ],
      notes: null,
    });
    expect(toEditBody(c).notes).toBe('плечо тянуло');
  });

  it('takes a weight the API takes: empty is 0, not text, not over 1000', () => {
    expect(isValidLoad('')).toBe(true);
    expect(isValidLoad('22,5')).toBe(true);
    expect(isValidLoad('abc')).toBe(false);
    expect(isValidLoad('1000,5')).toBe(false);
  });
});
