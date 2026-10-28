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
      <WorkoutNotebook plan={planOf(exercise)} onCollapse={vi.fn()} onLogged={vi.fn()} />
    </QueryClientProvider>,
  );
const card = () => screen.getByRole('heading', { name: BENCH.name }).closest('li')!;
const disc = (n: number) =>
  within(card()).getByRole<HTMLButtonElement>('checkbox', { name: `Подход ${String(n)}` });
/** The weight of set n in the table, as shown. */
const loadOf = (n: number) =>
  within(card()).getAllByRole('button', { name: /^Подход \d+, вес/ })[n - 1].textContent;
/** Set n in the edit sheet: changed there, then «Готово». */
const edit = async (n: number, change: (sheet: HTMLElement) => Promise<void>) => {
  const user = userEvent.setup();
  await user.click(
    within(card()).getByRole('button', { name: new RegExp(`^Подход ${String(n)}, вес`) }),
  );
  const sheet = await screen.findByRole('dialog', { name: `Подход ${String(n)}` });
  await change(sheet);
  await user.click(within(sheet).getByRole('button', { name: 'Готово' }));
};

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
    expect(loadOf(1)).toBe('—');
    // «В прошлый раз» stays a pale hint, not a weight.
    expect(within(card()).getAllByText('37,5 × 10')).toHaveLength(3);
    expect(disc(1).disabled).toBe(true);
    // Nor all at once without one.
    expect(within(card()).queryByRole('button', { name: 'Всё по плану' })).toBeNull();

    const user = userEvent.setup();
    await edit(1, (sheet) => user.type(within(sheet).getByLabelText('Вес, кг'), '40'));
    expect(disc(1).disabled).toBe(false);
    // The weight went on to the sets below (W5).
    expect([loadOf(2), loadOf(3)]).toEqual(['40', '40']);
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
    for (const n of [1, 2, 3])
      await edit(n, async (sheet) => {
        const more = within(sheet).getByRole('button', { name: 'Больше повторений' });
        for (let r = 0; r < 4; r++) await user.click(more);
      });
    // One set ticked, at the top: nothing to say until all are.
    expect(within(card()).queryByText(/до верха/)).toBeNull();
    await user.click(disc(2));
    expect(within(card()).queryByText('верх диапазона')).toBeNull();
    await user.click(disc(3));
    // Done, so folded into its line: the sets and the verdict.
    expect(within(card()).getByText('3 × 40 × 12')).toBeTruthy();
    expect(within(card()).getByText(/верх диапазона/)).toBeTruthy();
  }, 15_000); // a dozen taps: slow when the whole repo is tested at once

  it('two misses: «Снизить до 35 кг?» — «Снизить» sets the sets not ticked to 35', async () => {
    renderNotebook(slot({ pendingRollback: 35 }));
    expect(within(card()).getByText('Две тренировки не выходит 8. Снизить до 35 кг?')).toBeTruthy();
    const user = userEvent.setup();
    await user.click(within(card()).getByRole('button', { name: 'Снизить' }));
    await waitFor(() => expect(loadOf(1)).toBe('35'));
    expect(rollbacks.map((r) => r.body)).toEqual([{ accept: true }]);
    expect(rollbacks[0].url).toContain('/api/me/slot-loads/slot-bench/rollback');
    expect(within(card()).queryByText(/Снизить до 35 кг/)).toBeNull();
  });

  it('«Оставить» keeps the weight and closes the card', async () => {
    renderNotebook(slot({ pendingRollback: 35 }));
    await userEvent.setup().click(within(card()).getByRole('button', { name: 'Оставить' }));
    await waitFor(() => expect(within(card()).queryByText(/Снизить до 35 кг/)).toBeNull());
    expect(loadOf(1)).toBe('40');
    expect(rollbacks.map((r) => r.body)).toEqual([{ accept: false }]);
  });
});
