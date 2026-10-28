import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExerciseDto, PlannedExerciseDto, TodayDto } from '@/shared/api';
import { Toaster } from '@/shared/ui';
import { WorkoutNotebook } from './WorkoutNotebook';

const exercise = (id: string, name: string): ExerciseDto => ({
  id,
  slug: id,
  name,
  equipment: [],
  primaryMuscles: [],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded: true,
  repTolerance: 1,
  mechanic: 'compound',
});
const PULL = exercise('pull', 'Подтягивания с отягощением');
const DIP = exercise('dip', 'Отжимания на брусьях с отягощением');

const slot = (patch: Partial<PlannedExerciseDto>): PlannedExerciseDto => ({
  sessionExerciseId: 'slot-pull',
  source: 'template',
  exercise: PULL,
  alternatives: [],
  role: 'main',
  sets: 3,
  repsMin: 6,
  repsMax: 8,
  deload: false,
  needsOneRepMax: false,
  prescribedLoad: 25,
  totalLoad: 105,
  percent: 0.8,
  belowBodyweight: false,
  oneRepMax: 130,
  previousLoad: 22.5,
  lastTime: { performedOn: '2026-10-14', sets: [{ load: 22.5, reps: 7, restSeconds: null }] },
  restTarget: 120,
  autoWarmup: null,
  bestOneRepMaxBefore: null,
  ...patch,
});

const planOf = (pull: Partial<PlannedExerciseDto> = {}): TodayDto => ({
  userProgram: {
    id: 'up',
    programId: 'street',
    programName: 'Стритлифтинг',
    variant: 'strength',
    startedOn: '2026-10-01',
    status: 'active',
    position: { block: 1, week: 0, weeksPerBlock: 4, blocks: 3 },
    overridesCount: 0,
  },
  week: { block: 1, week: 0, items: [], next: 'A', stalled: false, startedOn: null, days: null },
  sessionId: 'A',
  sessionKey: 'A',
  durationMinutes: 45,
  sessionName: 'Турник',
  deloadWeek: false,
  bodyweightKg: 80,
  exercises: [
    slot(pull),
    slot({
      sessionExerciseId: 'slot-dip',
      exercise: DIP,
      repsMin: 6,
      repsMax: 6,
      prescribedLoad: 20,
      restTarget: 180,
      lastTime: null,
    }),
  ],
  cycle: [{ phase: 'accumulation', percent: 0.8 }],
  hasPendingReview: false,
});

beforeEach(() => {
  localStorage.clear();
  // «Фокус» remembered on the device.
  localStorage.setItem('athletic.workout.mode', 'focus');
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
});

const renderFocus = (pull: Partial<PlannedExerciseDto> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WorkoutNotebook plan={planOf(pull)} onCollapse={vi.fn()} onLogged={vi.fn()} />
      <Toaster />
    </QueryClientProvider>,
  );
const focusName = () => screen.getByRole('heading', { level: 2 }).textContent;
const weight = () => screen.getByRole('button', { name: /^Подход \d+, вес/ });
const reps = () => screen.getByRole('button', { name: /^Подход \d+, повторений/ });
const done = () => screen.getByRole('button', { name: 'Сделал' });

describe('«Фокус» (task 050)', () => {
  it('«Сделал» ticks the set and starts the rest to the target; after the last set — the next exercise', async () => {
    renderFocus();
    expect(screen.getByRole('radio', { name: 'Фокус' }).getAttribute('aria-checked')).toBe('true');
    expect(focusName()).toBe(PULL.name);
    expect(screen.getByText('Подход 1 из 3')).toBeTruthy();
    const user = userEvent.setup();
    await user.click(done());
    expect(screen.getByText('Подход 2 из 3')).toBeTruthy();
    expect(screen.getByRole('timer').textContent).toBe('отдых 0:00 / 2:00');
    await user.click(done());
    await user.click(done());
    // The next set is the dips': the bar says so, and they come after a moment.
    expect(screen.getByRole('timer').textContent).toContain(`дальше ${DIP.name}`);
    await waitFor(() => expect(focusName()).toBe(DIP.name));
    expect(screen.getByText('Подход 1 из 3')).toBeTruthy();
  });

  it('dragging the weight 44 px up is two steps; the reps one a step; a tap opens the sheet', async () => {
    renderFocus();
    fireEvent.pointerDown(weight(), { clientY: 300, pointerId: 1 });
    fireEvent.pointerMove(weight(), { clientY: 256, pointerId: 1 });
    fireEvent.pointerUp(weight(), { clientY: 256, pointerId: 1 });
    // Pull-ups step by 2,5: 25 → 30; the sets below take it (W5).
    expect(weight().getAttribute('aria-label')).toMatch(/^Подход 1, вес 30:/);
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.pointerDown(reps(), { clientY: 300, pointerId: 1 });
    fireEvent.pointerMove(reps(), { clientY: 322, pointerId: 1 });
    fireEvent.pointerUp(reps(), { clientY: 322, pointerId: 1 });
    expect(reps().getAttribute('aria-label')).toMatch(/^Подход 1, повторений 5:/);

    fireEvent.pointerDown(weight(), { clientY: 300, pointerId: 1 });
    fireEvent.pointerUp(weight(), { clientY: 301, pointerId: 1 });
    expect(await screen.findByRole('dialog', { name: 'Подход 1' })).toBeTruthy();
  });

  it('one line against last time: up in weight is «↑ +2,5 кг»', () => {
    renderFocus();
    expect(screen.getByText('+2,5 кг к прошлому разу')).toBeTruthy();
  });

  it('a set over the best estimate is a record: a toast and the badge; the first time none', async () => {
    const first = renderFocus();
    await userEvent.setup().click(done());
    expect(screen.queryByText('Рекорд')).toBeNull();
    first.unmount();
    localStorage.removeItem('athletic.draft:up:1:0:A');

    // 80 + 25 kg × 6 is about 125 kg: over 120.
    renderFocus({ bestOneRepMaxBefore: 120 });
    await userEvent.setup().click(done());
    expect(await screen.findByText(/^Рекорд: оценка 1ПМ \d+(,\d)? кг$/)).toBeTruthy();
    expect(screen.getByText('Рекорд')).toBeTruthy();
  });

  it('arrows and a swipe go between exercises; ‹ and › too', async () => {
    renderFocus();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(focusName()).toBe(DIP.name);
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(focusName()).toBe(PULL.name);

    const view = screen.getByRole('region', { name: PULL.name });
    fireEvent.pointerDown(view, { clientX: 300, clientY: 400 });
    fireEvent.pointerUp(view, { clientX: 220, clientY: 410 });
    expect(focusName()).toBe(DIP.name);
    // Mostly up and down: not a swipe.
    const dips = screen.getByRole('region', { name: DIP.name });
    fireEvent.pointerDown(dips, { clientX: 300, clientY: 400 });
    fireEvent.pointerUp(dips, { clientX: 370, clientY: 480 });
    expect(focusName()).toBe(DIP.name);

    await userEvent.setup().click(screen.getByRole('button', { name: 'Предыдущее упражнение' }));
    expect(focusName()).toBe(PULL.name);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Предыдущее упражнение' }).disabled,
    ).toBe(true);
  });

  it('the rest target is chosen in «⋯» for this workout', async () => {
    renderFocus();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: `Действия: ${PULL.name}` }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Отдых: 3:00' }));
    await user.click(done());
    expect(screen.getByRole('timer').textContent).toBe('отдых 0:00 / 3:00');
    await user.click(
      within(screen.getByRole('timer').parentElement!).getByRole('button', { name: 'Скрыть' }),
    );
    expect(screen.queryByRole('timer')).toBeNull();
  });

  it('«Обзор» back: remembered on the device', async () => {
    renderFocus();
    await userEvent.setup().click(screen.getByRole('radio', { name: 'Обзор' }));
    expect(localStorage.getItem('athletic.workout.mode')).toBe('overview');
    expect(screen.queryByRole('button', { name: 'Сделал' })).toBeNull();
  });
});
