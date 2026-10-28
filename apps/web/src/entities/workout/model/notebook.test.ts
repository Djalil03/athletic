import { describe, expect, it } from 'vitest';
import type { ExerciseDto } from '@/shared/api';
import {
  carryLoad,
  carryTargets,
  currentOf,
  isComplete,
  progressOf,
  setsLine,
  tickAll,
  type Notebook,
  type NotebookExercise,
  type NotebookSet,
} from './notebook';

const exercise = (id: string, bodyweightLoaded = false): ExerciseDto => ({
  id,
  slug: id,
  name: id,
  equipment: [],
  primaryMuscles: [],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded,
  repTolerance: 1,
  mechanic: null,
});
const set = (load: string, reps: number, done = false): NotebookSet => ({
  load,
  reps,
  done,
  restSeconds: null,
});
const item = (key: string, sets: NotebookSet[], patch: Partial<NotebookExercise> = {}) => ({
  key,
  slotId: key,
  exercise: exercise(key),
  sets,
  removed: false,
  lastTime: null,
  ...patch,
});
const nb = (...exercises: NotebookExercise[]): Notebook => ({
  clientId: 'c',
  readiness: null,
  notes: '',
  exercises,
});

describe('notebook (task 049)', () => {
  it('the current exercise is the first one not left out with a set to tick', () => {
    const n = nb(
      item('squat', [set('50', 12, true)]),
      item('bench', [set('40', 12)], { removed: true }),
      item('row', [set('40', 12)]),
    );
    expect(currentOf(n)).toBe('row');
    expect(currentOf(nb(item('squat', [set('50', 12, true)])))).toBeNull();
  });

  it('«Всё по плану» ticks the sets left as they stand; «2/3» and done follow', () => {
    const n = nb(item('squat', [set('50', 12, true), set('50', 12), set('50', 12)]));
    expect(progressOf(n.exercises[0])).toEqual({ done: 1, total: 3 });
    const all = tickAll(n, 'squat');
    expect(all.exercises[0].sets.map((s) => [s.load, s.reps, s.done])).toEqual([
      ['50', 12, true],
      ['50', 12, true],
      ['50', 12, true],
    ]);
    expect(isComplete(all.exercises[0])).toBe(true);
    expect(isComplete(item('none', []))).toBe(false);
  });

  it('«Всё по плану» takes last time’s weight for a set with none', () => {
    const n = nb(
      item('curl', [set('', 10), set('', 0)], {
        lastTime: {
          performedOn: '2026-10-20',
          sets: [{ load: 12.5, reps: 11, restSeconds: null }],
        },
      }),
    );
    expect(tickAll(n, 'curl').exercises[0].sets.map((s) => [s.load, s.reps])).toEqual([
      ['12,5', 10],
      ['12,5', 11],
    ]);
  });

  it('a new weight goes on to the sets below not ticked yet, not above, not the ticked ones', () => {
    const e = item('squat', [
      set('50', 12, true),
      set('55', 12),
      set('50', 12, true),
      set('50', 10),
    ]);
    expect(carryTargets(e, 1, '55')).toEqual([3]);
    expect(carryTargets(e, 3, '55')).toEqual([]);
    const after = carryLoad(nb(e), 'squat', 1, '55');
    expect(after.exercises[0].sets.map((s) => s.load)).toEqual(['50', '55', '50', '55']);
    // The reps stay.
    expect(after.exercises[0].sets[3].reps).toBe(10);
  });

  it('the line of what was done: alike, one weight, or each', () => {
    const line = (sets: NotebookSet[], bw = false) =>
      setsLine({ ...item('x', sets), exercise: exercise('x', bw) }, 'ru');
    expect(line([set('50', 12, true), set('50', 12, true), set('50', 12, true)])).toBe(
      '3 × 50 × 12',
    );
    expect(line([set('50', 12, true), set('50', 11, true), set('50', 10)])).toBe('50 × 12, 11');
    expect(line([set('50', 12, true), set('45', 10, true)])).toBe('50 × 12 · 45 × 10');
    expect(line([set('22,5', 5, true), set('22,5', 5, true)], true)).toBe('2 × +22,5 × 5');
    expect(line([set('50', 12)])).toBe('');
  });
});
