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
import type { RecommendationDto } from '@/shared/api';
import { RecommendSheet } from './RecommendSheet';

const summary = (slug: string, name: string) => ({
  id: slug,
  slug,
  tier: 'base' as const,
  sport: 'fitness',
  name,
  description: null,
  variants: ['mass'],
  weeksPerBlock: 4,
  blocks: 6,
  sessionsPerWeek: 2,
  goal: 'mass' as const,
  level: 'novice' as const,
  daysPerWeek: [3],
  sessionMinutes: 60,
  equipment: [],
  fitsIf: null,
  published: true,
});

let sent: unknown = null;
function serve(found: RecommendationDto[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string, init?: RequestInit) => {
      if (new URL(input, 'http://localhost').pathname === '/api/programs/recommend') {
        sent = JSON.parse(init?.body as string);
        return Promise.resolve(
          new Response(JSON.stringify(found), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
        );
      }
      return Promise.resolve(new Response('null', { status: 404 }));
    }),
  );
}

function renderSheet(onSeeAll = vi.fn()) {
  const root = createRootRoute({ component: Outlet });
  const index = createRoute({
    getParentRoute: () => root,
    path: '/',
    component: () => (
      <RecommendSheet
        open
        onOpenChange={() => undefined}
        sports={['streetlifting']}
        onSeeAll={onSeeAll}
      />
    ),
  });
  const program = createRoute({
    getParentRoute: () => root,
    path: '/programs/$slug',
    component: () => null,
  });
  const router = createRouter({
    routeTree: root.addChildren([index, program]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { onSeeAll };
}

afterEach(() => {
  vi.unstubAllGlobals();
  sent = null;
});

describe('RecommendSheet (task 035)', () => {
  it('mass, 3 days, under a year: the full body first, «Лучше всего подходит» with the reason', async () => {
    serve([
      {
        program: summary('fullbody-3', 'Фулбади 3 дня'),
        reason: 'daysAndLevel',
        daysGap: null,
        otherGoal: false,
      },
      {
        program: summary('ppl-3', 'Тяни / толкай / ноги — 3 дня'),
        reason: null,
        daysGap: null,
        otherGoal: false,
      },
    ]);
    const { onSeeAll } = renderSheet();
    const user = userEvent.setup();
    expect(await screen.findByText('Чего хочешь?')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Набрать массу' }));
    await user.click(await screen.findByRole('button', { name: '3' }));
    await user.click(await screen.findByRole('button', { name: 'Меньше года' }));

    await waitFor(() => expect(sent).toEqual({ goal: 'mass', days: '3', experience: 'under1' }));
    const best = await screen.findByRole('link', { name: /Фулбади 3 дня/ });
    expect(best.textContent).toContain('Лучше всего подходит');
    expect(best.textContent).toContain('Совпадают и дни в неделю, и опыт');
    expect(best.getAttribute('href')).toBe('/programs/fullbody-3');
    expect(screen.getByText('Ещё подходят')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Смотреть все' }));
    expect(onSeeAll).toHaveBeenCalledWith('mass');
  });

  it('a sport asks which; one without programmes says «Скоро»', async () => {
    serve([]);
    renderSheet();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Вид спорта' }));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /Армрестлинг/ }).disabled).toBe(
      true,
    );
    expect(screen.getByRole('button', { name: /Армрестлинг/ }).textContent).toContain('Скоро');
    await user.click(screen.getByRole('button', { name: 'Стритлифтинг' }));
    await user.click(await screen.findByRole('button', { name: '5–6' }));
    await user.click(await screen.findByRole('button', { name: '1–3 года' }));
    await waitFor(() =>
      expect(sent).toEqual({
        goal: 'sport',
        sport: 'streetlifting',
        days: '5-6',
        experience: '1to3',
      }),
    );
    expect(await screen.findByText('Под эти ответы программы пока нет')).toBeTruthy();
  });

  it('no way with the days asked for: how far it is, and the free workout is offered (task 062)', async () => {
    serve([
      {
        program: summary('upper-lower', 'Верх / низ'),
        reason: 'level',
        daysGap: { offered: 4, wanted: '3' },
        otherGoal: false,
      },
    ]);
    renderSheet();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Набрать массу' }));
    await user.click(await screen.findByRole('button', { name: '3' }));
    await user.click(await screen.findByRole('button', { name: '1–3 года' }));
    const card = await screen.findByRole('link', { name: /Верх \/ низ/ });
    expect(card.textContent).toContain('Тренировок в неделю: 4 вместо 3');
    expect(screen.getByRole('link', { name: 'Свободная тренировка' }).getAttribute('href')).toBe(
      '/workout/free',
    );
  });

  it('a goal with nothing in it: the nearest programme of another, said so', async () => {
    serve([
      {
        program: summary('fullbody-3', 'Фулбади 3 дня'),
        reason: 'days',
        daysGap: null,
        otherGoal: true,
      },
    ]);
    renderSheet();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Вид спорта' }));
    await user.click(screen.getByRole('button', { name: 'Стритлифтинг' }));
    await user.click(await screen.findByRole('button', { name: '3' }));
    await user.click(await screen.findByRole('button', { name: '1–3 года' }));
    expect(await screen.findByText(/программы пока нет — вот ближайшая/)).toBeTruthy();
    expect(await screen.findByRole('link', { name: /Фулбади 3 дня/ })).toBeTruthy();
  });
});
