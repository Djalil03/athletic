import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HistoryExerciseDto, WorkoutHistoryItemDto } from '@/shared/api';
import { WorkoutHistory } from './WorkoutHistory';

const pull = (patch: Partial<HistoryExerciseDto> = {}): HistoryExerciseDto => ({
  exerciseId: 'pull',
  name: 'Подтягивания с отягощением',
  bodyweightLoaded: true,
  sets: [{ id: 's1', load: 22.5, totalLoad: 102.5, reps: 5, restSeconds: null, kind: 'working' }],
  outcome: 'complete',
  missedReps: 0,
  oneRepMaxBefore: 130,
  oneRepMaxAfter: 132.5,
  isPr: false,
  ...patch,
});
const item = (patch: Partial<WorkoutHistoryItemDto>): WorkoutHistoryItemDto => ({
  id: 'w',
  kind: 'program',
  performedOn: '2026-10-20',
  durationMinutes: null,
  tonnage: 0,
  notes: null,
  editable: true,
  sessionName: 'Турник',
  readiness: 'green',
  block: 1,
  week: 2,
  phase: 'intensification',
  exercises: [pull()],
  ...patch,
});

/** The running programme is at block 2, week 3 (0-based 1, 2). */
const FEED: WorkoutHistoryItemDto[] = [
  item({
    id: 'b',
    sessionName: 'Брусья',
    notes: 'локоть ныл',
    exercises: [
      pull({
        exerciseId: 'dip',
        name: 'Брусья',
        sets: [
          { id: 'd1', load: 20, totalLoad: 100, reps: 6, restSeconds: null, kind: 'working' },
          { id: 'd2', load: 20, totalLoad: 100, reps: 6, restSeconds: 130, kind: 'working' },
        ],
      }),
    ],
  }),
  item({ id: 'skip', kind: 'skip', sessionName: 'Арм 2', exercises: [], readiness: undefined }),
  item({
    id: 'free',
    kind: 'free',
    sessionName: null,
    readiness: undefined,
    block: null,
    week: null,
    phase: undefined,
  }),
  item({ id: 'a-old-week', week: 1 }),
  item({ id: 'old-block', block: 0, week: 3, editable: false }),
];

let deleted: string[] = [];
function serve() {
  deleted = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const json = (body: unknown, status = 200) =>
        Promise.resolve(
          new Response(body === null ? null : JSON.stringify(body), {
            status,
            headers: { 'content-type': 'application/json' },
          }),
        );
      if (init?.method === 'DELETE') {
        deleted.push(url);
        return json(null, 204);
      }
      if (url.includes('/programs/active'))
        return json({ position: { block: 1, week: 2, weeksPerBlock: 4, blocks: 3 } });
      if (url.includes('/me/workouts')) return json({ items: FEED, nextCursor: null });
      return json(null);
    }),
  );
}
afterEach(() => vi.unstubAllGlobals());

function renderFeed() {
  const root = createRootRoute({ component: Outlet });
  const index = createRoute({ getParentRoute: () => root, path: '/', component: WorkoutHistory });
  const edit = createRoute({
    getParentRoute: () => root,
    path: '/progress/workouts/$workoutId',
    component: () => <p>edit page</p>,
  });
  const router = createRouter({
    routeTree: root.addChildren([index, edit]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const rowOf = (name: string) =>
  screen.getByRole('button', { name: new RegExp(`^${name}`) }).closest('li')!;

describe('WorkoutHistory', () => {
  it('skips and free workouts are marked; a row opens to rest and the note', async () => {
    serve();
    renderFeed();
    expect(await screen.findByText('Арм 2 · пропуск')).toBeTruthy();
    // The free workout leads with its first exercise and says it is free.
    const free = screen.getAllByText('свободная');
    expect(free).toHaveLength(1);

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /^Брусья/ }));
    const row = within(rowOf('Брусья'));
    expect(row.getAllByText('+20 × 6')).toHaveLength(2);
    expect(row.getByText('отдых 2:10')).toBeTruthy();
    expect(row.getByText('локоть ныл')).toBeTruthy();
    expect(row.getByRole('link', { name: 'Исправить' }).getAttribute('href')).toBe(
      '/progress/workouts/b',
    );
    expect(row.getByRole('button', { name: 'Удалить' })).toBeTruthy();
  });

  it('a workout of a closed block has no buttons', async () => {
    serve();
    renderFeed();
    await screen.findByText('Арм 2 · пропуск');
    const rows = screen.getAllByRole('button', { name: /^Турник/ });
    await userEvent.setup().click(rows.at(-1)!);
    const row = within(rows.at(-1)!.closest('li')!);
    expect(row.queryByRole('link', { name: 'Исправить' })).toBeNull();
    expect(row.queryByRole('button', { name: 'Удалить' })).toBeNull();
  });

  it('deleting a session of this week gives it back; of a closed week, makes it a skip', async () => {
    serve();
    renderFeed();
    await screen.findByText('Арм 2 · пропуск');
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /^Брусья/ }));
    await user.click(within(rowOf('Брусья')).getByRole('button', { name: 'Удалить' }));
    const sheet = await screen.findByRole('dialog', { name: 'Удалить тренировку 20 окт?' });
    expect(within(sheet).getByText('Она снова станет доступна на этой неделе')).toBeTruthy();
    await user.click(within(sheet).getByRole('button', { name: 'Удалить' }));
    await waitFor(() => expect(deleted).toEqual(['/api/me/workouts/b']));

    const turnik = screen.getAllByRole('button', { name: /^Турник/ })[0];
    await user.click(turnik);
    await user.click(within(turnik.closest('li')!).getByRole('button', { name: 'Удалить' }));
    expect(await screen.findByText('Она будет отмечена как пропуск')).toBeTruthy();
  });
});
