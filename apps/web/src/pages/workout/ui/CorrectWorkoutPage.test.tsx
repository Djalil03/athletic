import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WorkoutHistoryItemDto } from '@/shared/api';
import { CorrectWorkoutPage } from './CorrectWorkoutPage';

const workout: WorkoutHistoryItemDto = {
  id: 'w1',
  kind: 'free',
  performedOn: '2026-12-20',
  notes: null,
  editable: true,
  sessionName: null,
  readiness: null,
  block: null,
  week: null,
  phase: undefined,
  durationMinutes: null,
  tonnage: 0,
  exercises: [
    {
      exerciseId: 'pull',
      name: 'Подтягивания',
      bodyweightLoaded: true,
      sets: [{ id: 's1', load: 10, totalLoad: 90, reps: 5, restSeconds: null, kind: 'working' }],
      outcome: null,
      missedReps: null,
      oneRepMaxBefore: null,
      oneRepMaxAfter: null,
      isPr: false,
    },
  ],
};

afterEach(() => vi.unstubAllGlobals());

function renderPage() {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify(workout), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    ),
  );
  const root = createRootRoute({ component: Outlet });
  const edit = createRoute({
    getParentRoute: () => root,
    path: '/',
    component: () => <CorrectWorkoutPage workoutId="w1" />,
  });
  const feed = createRoute({
    getParentRoute: () => root,
    path: '/progress',
    component: () => <p>Лента</p>,
  });
  const router = createRouter({
    routeTree: root.addChildren([edit, feed]),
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

describe('CorrectWorkoutPage: «Отмена» (task 066)', () => {
  it('without edits it goes back to the feed at once', async () => {
    renderPage();
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Отмена' }));
    expect(await screen.findByText('Лента')).toBeTruthy();
  });

  it('with edits it asks first: «Остаться» keeps them, «Уйти без сохранения» leaves', async () => {
    renderPage();
    const user = userEvent.setup();
    await user.click((await screen.findAllByRole('button', { name: 'Больше повторений' }))[0]);
    await user.click(screen.getByRole('button', { name: 'Отмена' }));
    expect(await screen.findByRole('alertdialog')).toBeTruthy();
    expect(screen.queryByText('Лента')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Остаться' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    // The edit is still there and the page did not reload.
    expect(screen.getByRole('button', { name: 'Сохранить изменения' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Отмена' }));
    await user.click(await screen.findByRole('button', { name: 'Уйти без сохранения' }));
    expect(await screen.findByText('Лента')).toBeTruthy();
  });
});
