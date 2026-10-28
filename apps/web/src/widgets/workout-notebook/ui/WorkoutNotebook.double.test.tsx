import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExerciseDto, PlannedExerciseDto, TodayDto } from '@/shared/api';
import { WorkoutNotebook } from './WorkoutNotebook';

const BENCH: ExerciseDto = {
  id: 'bench',
  slug: 'bench-press',
  name: 'Жим штанги лёжа',
  equipment: ['barbell'],
  primaryMuscles: ['chest'],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded: false,
  repTolerance: 1,
  mechanic: null,
};

/** «Фулбади 3 дня», bench 3 × 8–12 by double progression (task 036). */
const slot = (patch: Partial<PlannedExerciseDto>): PlannedExerciseDto => ({
  sessionExerciseId: 'slot-bench',
  source: 'template',
  exercise: BENCH,
  alternatives: [],
  role: 'main',
  sets: 3,
  repsMin: 8,
  repsMax: 12,
  deload: false,
  needsOneRepMax: false,
  prescribedLoad: 40,
  totalLoad: 40,
  percent: null,
  belowBodyweight: false,
  oneRepMax: null,
  previousLoad: null,
  weightRule: 'double',
  pickWeight: null,
  pendingRollback: null,
  lastTime: null,
  restTarget: 120,
  autoWarmup: null,
  bestOneRepMaxBefore: null,
  ...patch,
});
const planOf = (exercise: PlannedExerciseDto): TodayDto => ({
  userProgram: {
    id: 'up',
    programId: 'fullbody',
    programName: 'Фулбади 3 дня',
    variant: 'mass',
    startedOn: '2026-10-20',
    status: 'active',
    position: { block: 0, week: 0, weeksPerBlock: 4, blocks: 6 },
    overridesCount: 0,
  },
  week: { block: 0, week: 0, items: [], next: 'A', stalled: false, startedOn: null, days: null },
  sessionId: 'A',
  sessionKey: 'A',
  durationMinutes: 45,
  sessionName: 'Тренировка A',
  deloadWeek: false,
  bodyweightKg: 80,
  exercises: [exercise],
  cycle: [],
  hasPendingReview: false,
});

let rollbacks: { url: string; body: unknown }[] = [];
beforeEach(() => {
  rollbacks = [];
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const json = (body: unknown) =>
        Promise.resolve(
          new Response(JSON.stringify(body), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
        );
      if (url.includes('/rollback')) {
        const body = JSON.parse(init?.body as string) as { accept: boolean };
        rollbacks.push({ url, body });
        return json({
          slotId: 'slot-bench',
          exerciseId: 'bench',
          load: body.accept ? 35 : 40,
          failuresInRow: 0,
          pendingRollback: null,
        });
      }
      return json(null);
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const renderNotebook = (exercise: PlannedExerciseDto) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WorkoutNotebook plan={planOf(exercise)} onLogged={vi.fn()} />
    </QueryClientProvider>,
  );
const card = () => screen.getByRole('heading', { name: BENCH.name }).closest('li')!;
const disc = (n: number) =>
  within(card()).getByRole<HTMLButtonElement>('checkbox', { name: `Подход ${String(n)}` });
const loadField = (n: number) => within(card()).getAllByRole<HTMLInputElement>('textbox')[n - 1];

describe('double progression in the notebook (task 036)', () => {
  it('no weight yet: the hint to pick one, the field empty, no tick without a weight', async () => {
    renderNotebook(
      slot({
        prescribedLoad: null,
        totalLoad: null,
        pickWeight: { targetReps: 12 },
        lastTime: {
          performedOn: '2026-10-14',
          sets: [{ load: 37.5, reps: 10, restSeconds: null }],
        },
      }),
    );
    expect(
      within(card()).getByText('Подбери вес, с которым сделаешь 12 повторений с запасом 1–2'),
    ).toBeTruthy();
    expect(loadField(1).value).toBe('');
    // «В прошлый раз» stays a pale hint, not a weight.
    expect(within(card()).getAllByText('в прошлый раз 37,5 × 10')).toHaveLength(3);
    expect(disc(1).disabled).toBe(true);

    const user = userEvent.setup();
    await user.type(loadField(1), '40');
    expect(disc(1).disabled).toBe(false);
    await user.click(disc(1));
    expect(disc(1).getAttribute('aria-checked')).toBe('true');
  });

  it('«до верха»: the worst ticked set against the top; all at the top — «верх диапазона»', async () => {
    renderNotebook(slot({}));
    const user = userEvent.setup();
    // Sets start at the bottom of the range: 8 → 4 short of 12.
    await user.click(disc(1));
    expect(within(card()).getByText('до верха: +4')).toBeTruthy();
    // Four more reps on each set, then the other two ticked.
    const more = within(card()).getAllByRole('button', { name: 'Больше повторений' });
    for (const button of more) for (let r = 0; r < 4; r++) await user.click(button);
    // One set ticked, at the top: nothing to say until all are.
    expect(within(card()).queryByText(/до верха/)).toBeNull();
    await user.click(disc(2));
    expect(within(card()).queryByText('верх диапазона')).toBeNull();
    await user.click(disc(3));
    expect(within(card()).getByText('верх диапазона')).toBeTruthy();
  }, 15_000); // a dozen taps: slow when the whole repo is tested at once

  it('two misses: «Снизить до 35 кг?» — «Снизить» sets the sets not ticked to 35', async () => {
    renderNotebook(slot({ pendingRollback: 35 }));
    expect(within(card()).getByText('Две тренировки не выходит 8. Снизить до 35 кг?')).toBeTruthy();
    const user = userEvent.setup();
    await user.click(within(card()).getByRole('button', { name: 'Снизить' }));
    await waitFor(() => expect(loadField(1).value).toBe('35'));
    expect(rollbacks.map((r) => r.body)).toEqual([{ accept: true }]);
    expect(rollbacks[0].url).toContain('/api/me/slot-loads/slot-bench/rollback');
    expect(within(card()).queryByText(/Снизить до 35 кг/)).toBeNull();
  });

  it('«Оставить» keeps the weight and closes the card', async () => {
    renderNotebook(slot({ pendingRollback: 35 }));
    await userEvent.setup().click(within(card()).getByRole('button', { name: 'Оставить' }));
    await waitFor(() => expect(within(card()).queryByText(/Снизить до 35 кг/)).toBeNull());
    expect(loadField(1).value).toBe('40');
    expect(rollbacks.map((r) => r.body)).toEqual([{ accept: false }]);
  });
});
