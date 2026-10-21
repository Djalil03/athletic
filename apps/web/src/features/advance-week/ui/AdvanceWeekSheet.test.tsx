import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WeekDto } from '@/shared/api';
import { AdvanceWeekSheet } from './AdvanceWeekSheet';

const week = (w: number): WeekDto => ({
  block: 0,
  week: w,
  items: [
    { sessionId: 'A', name: 'Турник', status: 'done' },
    { sessionId: 'arm1', name: 'Арм 1', status: 'todo' },
    { sessionId: 'arm2', name: 'Арм 2', status: 'todo' },
  ],
  next: 'arm1',
  stalled: false,
  startedOn: '2026-10-20',
  days: 1,
});

/** POST /me/week/advance answers with the programme in `block`, `week`. */
function answer(block: number, w: number) {
  const fetchMock = vi.fn(() =>
    Promise.resolve(
      new Response(
        JSON.stringify({
          userProgram: { position: { block, week: w, weeksPerBlock: 4, blocks: 3 } },
          skipped: ['arm1', 'arm2'],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    ),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderSheet(dto: WeekDto, onOpenChange = vi.fn()) {
  const root = createRootRoute({ component: Outlet });
  const index = createRoute({
    getParentRoute: () => root,
    path: '/',
    component: () => (
      <AdvanceWeekSheet open onOpenChange={onOpenChange} week={dto} weeksPerBlock={4} />
    ),
  });
  const review = createRoute({
    getParentRoute: () => root,
    path: '/review',
    component: () => <p>review page</p>,
  });
  const router = createRouter({
    routeTree: root.addChildren([index, review]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, onOpenChange };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AdvanceWeekSheet', () => {
  it('lists what is not done, skips it on "Перейти" and closes', async () => {
    const fetchMock = answer(0, 1);
    const { onOpenChange } = renderSheet(week(0));
    expect(
      await screen.findByText(
        'Не сделаны: Арм 1, Арм 2. Отметить как пропуск и перейти к неделе 2?',
      ),
    ).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Перейти' }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/api\/me\/week\/advance$/);
    expect(JSON.parse(init.body as string)).toEqual({ block: 0, week: 0 });
  });

  it('the last week of a block: on to the wave review', async () => {
    answer(1, 0);
    const { router } = renderSheet(week(3));
    // Week 4 of 4 → week 1 of the next block.
    expect(await screen.findByText(/перейти к неделе 1\?/)).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Перейти' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/review'));
  });

  it('"Отмена" closes without a request', async () => {
    const fetchMock = answer(0, 1);
    const { onOpenChange } = renderSheet(week(0));
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Отмена' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
