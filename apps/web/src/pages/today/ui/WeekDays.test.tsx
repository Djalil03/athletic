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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localIsoDate, shiftIsoDate } from '@/shared/lib';
import { WeekDays } from './WeekDays';

const today = localIsoDate();
const monday = shiftIsoDate(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
let asked = '';

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      asked = url;
      return Promise.resolve(
        new Response(JSON.stringify({ dates: [monday, today] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const renderStrip = () => {
  const root = createRootRoute({ component: Outlet });
  const index = createRoute({ getParentRoute: () => root, path: '/', component: WeekDays });
  const progress = createRoute({
    getParentRoute: () => root,
    path: '/progress',
    validateSearch: (s: Record<string, unknown>) => ({ day: s.day as string | undefined }),
    component: () => <p>feed</p>,
  });
  const router = createRouter({
    routeTree: root.addChildren([index, progress]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
};

describe('WeekDays (task 053, SPEC app-v2 H1)', () => {
  it('Monday to Sunday from /me/calendar; today is the current date, not a link; days to come neither', async () => {
    renderStrip();
    const strip = await screen.findByRole('list', { name: 'Эта неделя' });
    expect(within(strip).getAllByRole('listitem')).toHaveLength(7);
    expect(asked).toContain(`from=${monday}`);
    expect(asked).toContain(`to=${shiftIsoDate(monday, 6)}`);
    await waitFor(() =>
      expect(strip.querySelector('[aria-current="date"]')?.getAttribute('aria-label')).toMatch(
        /была тренировка$/,
      ),
    );
    // Only the days gone by open the feed, each at its day.
    const links = within(strip).queryAllByRole('link');
    expect(links).toHaveLength(Math.round((Date.parse(today) - Date.parse(monday)) / 86_400_000));
    if (links[0]) {
      expect(links[0].getAttribute('href')).toBe(`/progress?day=${monday}`);
      expect(links[0].getAttribute('aria-label')).toMatch(/была тренировка$/);
    }
  });
});
