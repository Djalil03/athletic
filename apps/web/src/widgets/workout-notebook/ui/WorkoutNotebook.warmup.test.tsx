import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExerciseDto, PlannedExerciseDto, TodayDto } from '@/shared/api';
import { WorkoutNotebook } from './WorkoutNotebook';

const barbell = (id: string, name: string): ExerciseDto => ({
  id,
  slug: id,
  name,
  equipment: ['barbell'],
  primaryMuscles: [],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded: false,
  repTolerance: 1,
  mechanic: 'compound',
});
const SQUAT = barbell('squat', 'Присед со штангой');
const BENCH = barbell('bench', 'Жим штанги лёжа');

const slot = (exercise: ExerciseDto, patch: Partial<PlannedExerciseDto>): PlannedExerciseDto => ({
  sessionExerciseId: `slot-${exercise.id}`,
  source: 'template',
  exercise,
  alternatives: [],
  role: 'main',
  sets: 3,
  repsMin: 8,
  repsMax: 12,
  deload: false,
  needsOneRepMax: false,
  prescribedLoad: 50,
  totalLoad: 50,
  percent: null,
  belowBodyweight: false,
  oneRepMax: null,
  previousLoad: null,
  lastTime: null,
  weightRule: 'double',
  pickWeight: null,
  pendingRollback: null,
  restTarget: 120,
  autoWarmup: null,
  bestOneRepMaxBefore: null,
  ...patch,
});

/** «Фулбади A»: squat 50 kg first (its warm-up from the plan), then bench 40 kg. */
const plan: TodayDto = {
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
  durationMinutes: 55,
  sessionName: 'Тренировка A',
  deloadWeek: false,
  bodyweightKg: 80,
  exercises: [
    slot(SQUAT, {
      autoWarmup: [
        { load: 20, reps: 10, percent: 40 },
        { load: 30, reps: 5, percent: 60 },
        { load: 40, reps: 3, percent: 80 },
      ],
    }),
    slot(BENCH, { prescribedLoad: 40, totalLoad: 40 }),
  ],
  cycle: [],
  hasPendingReview: false,
};

let posted: unknown[] = [];
beforeEach(() => {
  posted = [];
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url.includes('/api/me/workouts') && init?.method === 'POST')
        posted.push(JSON.parse(init.body as string));
      return Promise.resolve(
        new Response(JSON.stringify({ workoutId: 'w1', results: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const renderNotebook = (resume = false) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WorkoutNotebook plan={plan} resume={resume} onCollapse={vi.fn()} onLogged={vi.fn()} />
    </QueryClientProvider>,
  );
const card = (name: string) => screen.getByRole('heading', { name }).closest('li')!;
const warmups = (name: string) =>
  within(card(name)).queryAllByRole('checkbox', { name: /^Разминка \d/ });
const menu = async (name: string, item: string) => {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: `Действия: ${name}` }));
  await user.click(await screen.findByRole('menuitem', { name: item }));
};

describe('warm-up in the notebook (task 051, SPEC app-v2 W6)', () => {
  it('squat 50 kg first: three warm-up rows; their ticks move no hint and start no rest; sent as warmup', async () => {
    renderNotebook();
    expect(warmups(SQUAT.name).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Разминка 1: 20 × 10',
      'Разминка 2: 30 × 5',
      'Разминка 3: 40 × 3',
    ]);
    expect(warmups(BENCH.name)).toEqual([]);
    const user = userEvent.setup();
    for (const box of warmups(SQUAT.name)) await user.click(box);
    expect(warmups(SQUAT.name).every((b) => b.getAttribute('aria-checked') === 'true')).toBe(true);
    // A 40 × 3 warm-up is not «до верха: +9»; and no rest bar yet.
    expect(within(card(SQUAT.name)).queryByText(/до верха/)).toBeNull();
    expect(screen.queryByRole('timer')).toBeNull();

    await user.click(within(card(SQUAT.name)).getByRole('checkbox', { name: 'Подход 1' }));
    await user.click(screen.getByRole('button', { name: /^Самочувствие/ }));
    await user.click(await screen.findByRole('radio', { name: 'Хорошо' }));
    await user.click(screen.getByRole('button', { name: 'Записать тренировку' }));
    // Less than half of the sets ticked: it asks first (task 061).
    await user.click(await screen.findByRole('button', { name: 'Записать' }));
    await waitFor(() => expect(posted).toHaveLength(1));
    const [squat] = (posted[0] as { exercises: { sets: object[] }[] }).exercises;
    expect(squat.sets).toEqual([
      { load: 20, reps: 10, kind: 'warmup' },
      { load: 30, reps: 5, kind: 'warmup' },
      { load: 40, reps: 3, kind: 'warmup' },
      { load: 50, reps: 8 },
    ]);
  });

  it('«Добавить разминку» for the bench puts in its steps; «Убрать разминку» takes them away', async () => {
    renderNotebook();
    await userEvent.setup().click(screen.getByRole('button', { name: BENCH.name }));
    await menu(BENCH.name, 'Добавить разминку');
    expect(warmups(BENCH.name).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Разминка 1: 20 × 10',
      'Разминка 2: 22,5 × 5',
      'Разминка 3: 30 × 3',
    ]);
    await menu(BENCH.name, 'Убрать разминку');
    expect(warmups(BENCH.name)).toEqual([]);
  });

  it('«Всё по плану» ticks the warm-up too', async () => {
    renderNotebook();
    await userEvent
      .setup()
      .click(within(card(SQUAT.name)).getByRole('button', { name: 'Всё по плану' }));
    await userEvent.setup().click(screen.getByRole('button', { name: SQUAT.name }));
    expect(warmups(SQUAT.name).every((b) => b.getAttribute('aria-checked') === 'true')).toBe(true);
  });

  it('a draft begun yesterday: «Продолжить вчерашнюю?» even from «Продолжить тренировку»', async () => {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString();
    localStorage.setItem(
      'athletic.draft:up:0:0:A',
      JSON.stringify({
        clientId: 'c-1',
        readiness: 'green',
        notes: '',
        startedAt: yesterday,
        exercises: [],
      }),
    );
    renderNotebook(true);
    expect(screen.getByRole('heading', { name: 'Продолжить вчерашнюю?' })).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Сбросить' }));
    expect(screen.getByRole('heading', { name: SQUAT.name })).toBeTruthy();
    expect(localStorage.getItem('athletic.draft:up:0:0:A')).toBeNull();
  });
});
