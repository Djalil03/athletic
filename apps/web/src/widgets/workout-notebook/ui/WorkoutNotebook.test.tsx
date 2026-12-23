import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExerciseDto, PlannedExerciseDto, TodayDto } from '@/shared/api';
import { setRestTimerOn } from '@/features/rest-timer';
import { Toaster } from '@/shared/ui';
import { WorkoutNotebook } from './WorkoutNotebook';

const exercise = (id: string, name: string, bodyweightLoaded = false): ExerciseDto => ({
  id,
  slug: id,
  name,
  equipment: [],
  primaryMuscles: [],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded,
  repTolerance: 1,
  mechanic: null,
});
const PULL = exercise('pull', 'Подтягивания с отягощением', true);
const DIP = exercise('dip', 'Отжимания на брусьях с отягощением', true);
const MACHINE = exercise('machine', 'Брусья в тренажёре');
const PUSH = exercise('push', 'Отжимания');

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

/** Session A, week 1: pull-ups +25 × 6–8 (the last block +22,5), dips +20 × 6 (paused). */
const plan: TodayDto = {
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
    slot({}),
    slot({
      sessionExerciseId: 'slot-dip',
      exercise: DIP,
      alternatives: [MACHINE],
      role: 'accessory',
      repsMin: 6,
      repsMax: 6,
      prescribedLoad: 20,
      previousLoad: null,
      lastTime: null,
    }),
  ],
  cycle: [{ phase: 'accumulation', percent: 0.8 }],
  hasPendingReview: false,
};

let posted: unknown[] = [];
const json = (body: unknown) =>
  Promise.resolve(
    new Response(body === null ? '' : JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  );

beforeEach(() => {
  posted = [];
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url.includes('/api/me/workouts') && init?.method === 'POST') {
        posted.push(JSON.parse(init.body as string));
        return json({ workoutId: 'w1', results: [], userProgram: null });
      }
      if (url.includes('/api/exercises'))
        return json({ items: [PULL, DIP, MACHINE, PUSH], nextCursor: null });
      if (url.includes('/last')) return json(null);
      return json(null);
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const renderNotebook = (
  onLogged = vi.fn(),
  { resume = false, onCollapse = vi.fn() }: { resume?: boolean; onCollapse?: () => void } = {},
) => {
  const view = render(
    <QueryClientProvider client={new QueryClient()}>
      <WorkoutNotebook plan={plan} resume={resume} onCollapse={onCollapse} onLogged={onLogged} />
      <Toaster />
    </QueryClientProvider>,
  );
  return { ...view, onLogged, onCollapse };
};
const card = (name: string) => screen.getByRole('heading', { name }).closest('li')!;
const disc = (name: string, n: number) =>
  within(card(name)).getByRole('checkbox', { name: `Подход ${String(n)}` });
/** The weights of the table, as shown («+25» for pull-ups). */
const loads = (name: string) =>
  within(card(name))
    .getAllByRole('button', { name: /^Подход \d+, вес/ })
    .map((b) => b.textContent);
const menu = async (name: string, item: string) => {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: `Действия: ${name}` }));
  await user.click(await screen.findByRole('menuitem', { name: item }));
};
/** The lamp in the header, then «Хорошо». */
const rate = async () => {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /^Самочувствие/ }));
  await user.click(await screen.findByRole('radio', { name: 'Хорошо' }));
};
/** «Записать тренировку»; with less than half of the sets ticked it asks first (task 061). */
const finish = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: 'Записать тренировку' }));
  const yes = await screen
    .findByRole('button', { name: 'Записать' }, { timeout: 300 })
    .catch(() => null);
  if (yes) await user.click(yes);
};
const log = async () => {
  await rate();
  await finish(userEvent.setup());
  await waitFor(() => expect(posted).toHaveLength(1));
};

describe('WorkoutNotebook', () => {
  it('a set to plan is one tap; the current exercise is open, the next one closed', async () => {
    renderNotebook();
    await userEvent.setup().click(disc(PULL.name, 1));
    expect(disc(PULL.name, 1).getAttribute('aria-checked')).toBe('true');
    expect(loads(PULL.name)[0]).toBe('+25');
    expect(within(card(PULL.name)).getByText('по плану')).toBeTruthy();
    // Last time is there, by each set.
    expect(within(card(PULL.name)).getAllByText('+22,5 × 7')).toHaveLength(3);
    // Dips are not the current one: no table, the plan and «Всё по плану».
    expect(within(card(DIP.name)).queryByRole('table')).toBeNull();
    expect(within(card(DIP.name)).getByRole('button', { name: 'Всё по плану' })).toBeTruthy();
    // The chip strip counts the sets.
    const chips = screen.getByRole('navigation', { name: 'Упражнения тренировки' });
    expect(within(chips).getByText('1/3')).toBeTruthy();
  });

  it('«Всё по плану»: the exercise folds into its line, the next one is current', async () => {
    renderNotebook();
    const user = userEvent.setup();
    await user.click(within(card(PULL.name)).getByRole('button', { name: 'Всё по плану' }));
    expect(within(card(PULL.name)).queryByRole('table')).toBeNull();
    expect(within(card(PULL.name)).getByText('3 × +25 × 6')).toBeTruthy();
    expect(within(card(PULL.name)).getByRole('img', { name: 'Сделано' })).toBeTruthy();
    expect(within(card(DIP.name)).getByRole('table')).toBeTruthy();
    const chips = screen.getByRole('navigation', { name: 'Упражнения тренировки' });
    expect(
      within(chips).getByRole('button', { current: 'step' }).textContent?.startsWith(DIP.name),
    ).toBe(true);

    await log();
    const [pull] = (posted[0] as { exercises: { sets: { load: number; reps: number }[] }[] })
      .exercises;
    expect(pull.sets).toEqual([
      { load: 25, reps: 6 },
      { load: 25, reps: 6 },
      { load: 25, reps: 6 },
    ]);
  });

  it('a weight tapped opens the sheet; «Как прошлый» and «Готово» change the set, the weight goes on', async () => {
    renderNotebook();
    const user = userEvent.setup();
    await user.click(disc(PULL.name, 1));
    await user.click(within(card(PULL.name)).getByRole('button', { name: 'Подход 2, вес 25' }));
    const sheet = await screen.findByRole('dialog', { name: 'Подход 2' });
    const field = within(sheet).getByLabelText<HTMLInputElement>('Отягощение, кг');
    await user.clear(field);
    await user.type(field, '27,5');
    await user.click(within(sheet).getByRole('button', { name: 'Больше повторений' }));
    await user.click(within(sheet).getByRole('button', { name: 'Готово' }));
    expect(loads(PULL.name)).toEqual(['+25', '+27,5', '+27,5']);
    expect(await screen.findByText('Вес +27,5 кг — и для следующих подходов')).toBeTruthy();
    expect(
      within(card(PULL.name)).getByRole('button', { name: 'Подход 2, повторений 7' }),
    ).toBeTruthy();

    // «Как прошлый»: the set before, weight and reps.
    await user.click(within(card(PULL.name)).getByRole('button', { name: 'Подход 2, вес 27,5' }));
    const again = await screen.findByRole('dialog', { name: 'Подход 2' });
    await user.click(within(again).getByRole('button', { name: 'Как прошлый · +25 × 6' }));
    await user.click(within(again).getByRole('button', { name: 'Готово' }));
    expect(loads(PULL.name)).toEqual(['+25', '+25', '+25']);
  });

  it('"+ подход" copies the last set; the menu takes the last one away', async () => {
    renderNotebook();
    const user = userEvent.setup();
    await user.click(within(card(PULL.name)).getByRole('button', { name: '+ подход' }));
    expect(loads(PULL.name)).toEqual(['+25', '+25', '+25', '+25']);
    await menu(PULL.name, 'Убрать последний подход');
    expect(loads(PULL.name)).toHaveLength(3);
  });

  it('replacing dips: the alternatives on top, the weight is no longer the plan’s', async () => {
    renderNotebook();
    await menu(DIP.name, 'Заменить');
    const sheet = await screen.findByRole('dialog');
    const alternatives = within(sheet).getByRole('group', { name: 'Альтернативы' });
    await userEvent.setup().click(within(alternatives).getByRole('option', { name: MACHINE.name }));
    await waitFor(() => expect(screen.getByRole('heading', { name: MACHINE.name })).toBeTruthy());
    await userEvent.setup().click(screen.getByRole('button', { name: MACHINE.name }));
    expect(loads(MACHINE.name)).toEqual(['—', '—', '—']);
  });

  it('left out and brought back; what is left out is not sent', async () => {
    renderNotebook();
    const user = userEvent.setup();
    await menu(DIP.name, 'Убрать');
    expect(screen.getByText('Убрано')).toBeTruthy();
    await user.click(disc(PULL.name, 1));
    await log();
    expect(
      (posted[0] as { exercises: { exerciseId: string }[] }).exercises.map((e) => e.exerciseId),
    ).toEqual(['pull']);

    // Bring back works too.
    await user.click(screen.getByRole('button', { name: 'Вернуть' }));
    expect(screen.getByRole('heading', { name: DIP.name })).toBeTruthy();
  });

  it('no readiness yet: «Записать» opens the lamps', async () => {
    renderNotebook();
    const user = userEvent.setup();
    await user.click(disc(PULL.name, 1));
    await user.click(screen.getByRole('button', { name: 'Записать тренировку' }));
    const sheet = await screen.findByRole('dialog', { name: 'Самочувствие' });
    await user.click(within(sheet).getByRole('radio', { name: 'Хорошо' }));
    await finish(user);
    await waitFor(() => expect(posted).toHaveLength(1));
    expect((posted[0] as { readiness: string }).readiness).toBe('green');
  });

  it('less than half of the sets ticked: «Записать 1 из 6 подходов?» — back sends nothing, «Записать» does', async () => {
    renderNotebook();
    const user = userEvent.setup();
    await rate();
    await user.click(disc(PULL.name, 1));
    await user.click(screen.getByRole('button', { name: 'Записать тренировку' }));
    const sheet = await screen.findByRole('dialog', { name: 'Записать 1 из 6 подходов?' });
    await user.click(within(sheet).getByRole('button', { name: 'Вернуться' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(posted).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Записать тренировку' }));
    const again = await screen.findByRole('dialog', { name: 'Записать 1 из 6 подходов?' });
    await user.click(within(again).getByRole('button', { name: 'Записать' }));
    await waitFor(() => expect(posted).toHaveLength(1));
  });

  it('no network: a plain word instead of «Сохраняю…», and it goes by itself when it is back', async () => {
    renderNotebook();
    const user = userEvent.setup();
    await rate();
    for (const n of [1, 2, 3]) await user.click(disc(PULL.name, n));
    onlineManager.setOnline(false);
    try {
      await user.click(screen.getByRole('button', { name: 'Записать тренировку' }));
      expect(
        await screen.findByText('Нет сети. Тренировка сохранена на телефоне и отправится сама'),
      ).toBeDefined();
      expect(screen.queryByText('Сохраняю…')).toBeNull();
      expect(posted).toHaveLength(0);
    } finally {
      onlineManager.setOnline(true);
    }
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(await screen.findByText('Тренировка отправлена')).toBeDefined();
    expect(posted).toHaveLength(1);
  });

  it('half of the sets ticked or more goes without a question; none ticked is not sent', async () => {
    renderNotebook();
    const user = userEvent.setup();
    await rate();
    await user.click(screen.getByRole('button', { name: 'Записать тренировку' }));
    expect(
      (await screen.findByText('В тренировке нет ни одного выполненного подхода')).tagName,
    ).toBeDefined();
    expect(posted).toHaveLength(0);
    for (const n of [1, 2, 3]) await user.click(disc(PULL.name, n));
    await user.click(screen.getByRole('button', { name: 'Записать тренировку' }));
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('the rest between two ticked sets goes with the second one', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    renderNotebook();
    const user = userEvent.setup();
    await user.click(disc(PULL.name, 1));
    // The bar over the button, against the plan's target (W7).
    expect(screen.getByRole('timer').textContent).toBe('отдых 0:00 / 2:00');
    now.mockReturnValue(1_000_000 + 130_000);
    await user.click(disc(PULL.name, 2));
    await log();
    const [pull] = (posted[0] as { exercises: { sets: { restSeconds?: number }[] }[] }).exercises;
    expect(pull.sets.map((s) => s.restSeconds)).toEqual([undefined, 130]);
  });

  it('the rest timer switched off: no clock, no rest sent', async () => {
    setRestTimerOn(false);
    try {
      renderNotebook();
      const user = userEvent.setup();
      await user.click(disc(PULL.name, 1));
      await user.click(disc(PULL.name, 2));
      expect(screen.queryByRole('timer')).toBeNull();
      await log();
      const [pull] = (posted[0] as { exercises: { sets: object[] }[] }).exercises;
      expect(pull.sets.every((set) => !('restSeconds' in set))).toBe(true);
    } finally {
      setRestTimerOn(true);
    }
  });

  it('a closed tab comes back as "Продолжить тренировку?" with the same ticks and clientId', async () => {
    const first = renderNotebook();
    await userEvent.setup().click(disc(PULL.name, 1));
    // The draft on the device, with the key of the workout made when it was opened.
    const kept = JSON.parse(localStorage.getItem('athletic.draft:up:1:0:A') ?? 'null') as {
      clientId: string;
      startedAt: string;
    } | null;
    expect(kept?.clientId).toMatch(/^[0-9a-f-]{36}$/);
    first.unmount();

    renderNotebook();
    expect(screen.getByRole('heading', { name: 'Продолжить тренировку?' })).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Продолжить' }));
    expect(disc(PULL.name, 1).getAttribute('aria-checked')).toBe('true');
    await log();
    // Logged under the same clientId (a retry after a reload is one workout); the draft is gone.
    expect((posted[0] as { clientId: string }).clientId).toBe(kept!.clientId);
    // The duration is told from the opening of the notebook (task 048).
    expect((posted[0] as { startedAt: string }).startedAt).toBe(kept!.startedAt);
    expect(localStorage.getItem('athletic.draft:up:1:0:A')).toBeNull();
  });

  it('«Свернуть» leaves the draft; «Продолжить тренировку» brings it back without asking', async () => {
    const first = renderNotebook();
    const user = userEvent.setup();
    await user.click(disc(PULL.name, 1));
    await user.click(screen.getByRole('button', { name: 'Свернуть' }));
    expect(first.onCollapse).toHaveBeenCalledOnce();
    first.unmount();

    renderNotebook(vi.fn(), { resume: true });
    expect(screen.queryByRole('heading', { name: 'Продолжить тренировку?' })).toBeNull();
    expect(disc(PULL.name, 1).getAttribute('aria-checked')).toBe('true');
  });

  it('a reload during the rest brings the bar back with the same time; after 15 minutes it does not (task 058)', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    try {
      const first = renderNotebook();
      await userEvent.setup().click(disc(PULL.name, 1));
      first.unmount();

      now.mockReturnValue(1_000_000 + 45_000);
      const second = renderNotebook(vi.fn(), { resume: true });
      expect(screen.getByRole('timer').textContent).toBe('отдых 0:45 / 2:00');
      second.unmount();

      now.mockReturnValue(1_000_000 + 16 * 60_000);
      renderNotebook(vi.fn(), { resume: true });
      expect(screen.queryByRole('timer')).toBeNull();
    } finally {
      now.mockRestore();
    }
  });

  it('"Начать заново" drops the draft', async () => {
    const first = renderNotebook();
    await userEvent.setup().click(disc(PULL.name, 1));
    first.unmount();
    renderNotebook();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Начать заново' }));
    expect(disc(PULL.name, 1).getAttribute('aria-checked')).toBe('false');
  });

  it('a clear miss on the main lift offers last block’s weight for the sets left (012)', async () => {
    renderNotebook();
    const user = userEvent.setup();
    await user.click(
      within(card(PULL.name)).getByRole('button', { name: 'Подход 1, повторений 6' }),
    );
    const sheet = await screen.findByRole('dialog', { name: 'Подход 1' });
    for (let r = 6; r > 3; r--)
      await user.click(within(sheet).getByRole('button', { name: 'Меньше повторений' }));
    await user.click(within(sheet).getByRole('button', { name: 'Готово' }));
    await user.click(disc(PULL.name, 1));
    expect(screen.getByText('Тяжело идёт? Снизить до +22,5 кг на оставшиеся подходы')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Снизить' }));
    expect(loads(PULL.name)).toEqual(['+25', '+22,5', '+22,5']);
    expect(within(card(PULL.name)).getByText('недобор 3')).toBeTruthy();
  });
});
