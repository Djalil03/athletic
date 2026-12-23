import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExerciseDto, PlannedExerciseDto, TodayDto } from '@/shared/api';
import { Toaster } from '@/shared/ui';
import { WorkoutNotebook } from './WorkoutNotebook';

/** Task 061: a tick with no weight, or no reps, opens the sheet instead of saving a 0. */

const exercise = (
  id: string,
  name: string,
  equipment: string[],
  bodyweightLoaded = false,
): ExerciseDto => ({
  id,
  slug: id,
  name,
  equipment,
  primaryMuscles: [],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded,
  repTolerance: 1,
  mechanic: null,
});
const BENCH = exercise('bench', 'Жим лёжа', ['barbell', 'bench']);
const PULL = exercise('pull', 'Подтягивания', ['pull-up-bar'], true);
const PUSH = exercise('push', 'Отжимания от пола', ['body-only']);

const slot = (id: string, ex: ExerciseDto, patch: Partial<PlannedExerciseDto>) =>
  ({
    sessionExerciseId: id,
    source: 'template',
    exercise: ex,
    alternatives: [],
    role: 'main',
    sets: 3,
    repsMin: 8,
    repsMax: 8,
    deload: false,
    needsOneRepMax: true,
    prescribedLoad: null,
    totalLoad: null,
    percent: null,
    belowBodyweight: false,
    oneRepMax: null,
    previousLoad: null,
    lastTime: null,
    restTarget: 120,
    autoWarmup: null,
    bestOneRepMaxBefore: null,
    ...patch,
  }) as PlannedExerciseDto;

const plan: TodayDto = {
  userProgram: {
    id: 'up',
    programId: 'p',
    programName: 'Программа',
    variant: 'mass',
    startedOn: '2026-10-01',
    status: 'active',
    position: { block: 0, week: 0, weeksPerBlock: 4, blocks: 3 },
    overridesCount: 0,
  },
  week: { block: 0, week: 0, items: [], next: 'A', stalled: false, startedOn: null, days: null },
  sessionId: 'A',
  sessionKey: 'A',
  durationMinutes: 45,
  sessionName: 'День',
  deloadWeek: false,
  bodyweightKg: 80,
  exercises: [
    slot('s-bench', BENCH, {}),
    slot('s-pull', PULL, {}),
    slot('s-push', PUSH, { needsOneRepMax: false }),
    // A weight is planned but the reps are not: 0 reps in every set.
    slot(
      's-reps',
      { ...BENCH, id: 'bench2', name: 'Жим стоя' },
      {
        repsMin: null,
        repsMax: null,
        needsOneRepMax: false,
        prescribedLoad: 30,
      },
    ),
  ],
  cycle: [{ phase: 'accumulation', percent: 0.8 }],
  hasPendingReview: false,
};

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        new Response('null', { status: 200, headers: { 'content-type': 'application/json' } }),
      ),
    ),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const renderNotebook = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WorkoutNotebook plan={plan} onCollapse={vi.fn()} onLogged={vi.fn()} />
      <Toaster />
    </QueryClientProvider>,
  );
// The sheet hides the page behind it from the tree: the card is read through it.
const card = (name: string) => screen.getByRole('heading', { name, hidden: true }).closest('li')!;
const open = async (name: string) => {
  const user = userEvent.setup();
  if (within(card(name)).queryByRole('checkbox', { name: 'Подход 1' }) === null)
    await user.click(within(card(name)).getByRole('button', { name, expanded: false }));
  return user;
};
const disc = (name: string, n: number) =>
  within(card(name)).getByRole('checkbox', { name: `Подход ${String(n)}`, hidden: true });

describe('a tick that lacks a weight or reps', () => {
  it('a bar with no weight is not ticked: the sheet asks, then ticks it with 40 kg', async () => {
    renderNotebook();
    const user = await open('Жим лёжа');
    await user.click(disc('Жим лёжа', 1));
    expect(disc('Жим лёжа', 1).getAttribute('aria-checked')).toBe('false');

    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByRole('alert').textContent).toContain('Укажи вес');
    expect(document.activeElement).toBe(within(sheet).getByRole('textbox', { name: /Вес/ }));
    expect(within(sheet).getByRole<HTMLButtonElement>('button', { name: 'Готово' }).disabled).toBe(
      true,
    );
    // Not a pull-up: there is no «Без веса».
    expect(within(sheet).queryByRole('button', { name: 'Без веса' })).toBeNull();

    await user.type(within(sheet).getByRole('textbox', { name: /Вес/ }), '40');
    await user.click(within(sheet).getByRole('button', { name: 'Готово' }));
    expect(disc('Жим лёжа', 1).getAttribute('aria-checked')).toBe('true');
    expect(
      within(card('Жим лёжа')).getByRole('button', { name: /^Подход 1, вес/, hidden: true })
        .textContent,
    ).toContain('40');
  });

  it('pull-ups: «Без веса» ticks the set at an explicit 0; without the choice it is not ticked', async () => {
    renderNotebook();
    const user = await open('Подтягивания');
    await user.click(disc('Подтягивания', 1));
    expect(disc('Подтягивания', 1).getAttribute('aria-checked')).toBe('false');
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByRole('alert').textContent).toContain('Укажи вес');
    await user.click(within(sheet).getByRole('button', { name: 'Без веса' }));
    expect(disc('Подтягивания', 1).getAttribute('aria-checked')).toBe('true');
    expect(
      within(card('Подтягивания')).getByRole('button', { name: /^Подход 1, вес/, hidden: true })
        .textContent,
    ).toContain('0');
  });

  it('an exercise with no equipment: one tap, no question', async () => {
    renderNotebook();
    const user = await open('Отжимания от пола');
    await user.click(disc('Отжимания от пола', 1));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(disc('Отжимания от пола', 1).getAttribute('aria-checked')).toBe('true');
  });

  it('0 reps is not a set done: the sheet asks for the reps', async () => {
    renderNotebook();
    const user = await open('Жим стоя');
    await user.click(disc('Жим стоя', 1));
    expect(disc('Жим стоя', 1).getAttribute('aria-checked')).toBe('false');
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByRole('alert').textContent).toContain('Укажи повторения');
    expect(within(sheet).getByRole<HTMLButtonElement>('button', { name: 'Готово' }).disabled).toBe(
      true,
    );
    await user.click(within(sheet).getByRole('button', { name: 'Больше повторений' }));
    await user.click(within(sheet).getByRole('button', { name: 'Готово' }));
    expect(disc('Жим стоя', 1).getAttribute('aria-checked')).toBe('true');
  });

  it('«Всё по плану» ticks the sets that can be ticked and asks for the first one that cannot', async () => {
    renderNotebook();
    const user = await open('Жим лёжа');
    // Only the third set has a weight: 45 kg typed in its cell.
    await user.click(
      within(card('Жим лёжа')).getByRole('button', { name: /^Подход 3, вес/, hidden: false }),
    );
    const typing = await screen.findByRole('dialog');
    await user.type(within(typing).getByRole('textbox', { name: /Вес/ }), '45');
    await user.click(within(typing).getByRole('button', { name: 'Готово' }));
    expect(disc('Жим лёжа', 3).getAttribute('aria-checked')).toBe('false');

    await user.click(within(card('Жим лёжа')).getByRole('button', { name: 'Всё по плану' }));
    expect(disc('Жим лёжа', 3).getAttribute('aria-checked')).toBe('true');
    expect(disc('Жим лёжа', 1).getAttribute('aria-checked')).toBe('false');
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByRole('alert').textContent).toContain('Укажи вес');
    expect(sheet.textContent).toContain('Подход 1');
  });
});
