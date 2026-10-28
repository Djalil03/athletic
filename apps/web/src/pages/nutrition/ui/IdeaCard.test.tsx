import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FoodDto, IdeaDto } from '@/shared/api';
import { Toaster } from '@/shared/ui';
import { IdeaCard } from './IdeaCard';

const food = (id: string, name: string): FoodDto => ({
  id,
  type: 'product',
  source: 'athletic',
  name,
  brand: null,
  barcode: null,
  kcal: 100,
  protein: 10,
  fat: 1,
  carbs: 10,
  measures: [],
  translationStatus: 'reviewed',
  own: false,
  recent: false,
  attribution: null,
});
const IDEA: IdeaDto = {
  remaining: { kcal: 1613, protein: 129 },
  items: [
    { food: food('chicken', 'Куриная грудка отварная'), grams: 200, kcal: 306, protein: 59.6 },
    { food: food('buckwheat', 'Гречка отварная'), grams: 200, kcal: 220, protein: 8.4 },
  ],
  kcal: 526,
  protein: 68,
  meal: { id: 'dinner', key: 'dinner', name: null, hidden: false, position: 2 },
};

let calls: { method: string; url: string; body: unknown }[] = [];
let answer: IdeaDto | null = IDEA;
beforeEach(() => {
  calls = [];
  answer = IDEA;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push({ method, url, body: init?.body ? JSON.parse(init.body as string) : null });
      if (url.includes('/idea') && method === 'GET')
        return Promise.resolve(
          answer
            ? new Response(JSON.stringify(answer), {
                status: 200,
                headers: { 'content-type': 'application/json' },
              })
            : new Response(null, { status: 200 }),
        );
      if (url.endsWith('/dismiss')) return Promise.resolve(new Response(null, { status: 204 }));
      return Promise.resolve(
        new Response(JSON.stringify({ id: 'e' }), {
          status: 201,
          headers: { 'content-type': 'application/json' },
        }),
      );
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const renderCard = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <IdeaCard date="2026-10-28" />
      <Toaster />
    </QueryClientProvider>,
  );

describe('IdeaCard (task 057, SPEC app-v2 N7)', () => {
  it('what is left, the example and «Добавить в «Ужин»» — an entry per item', async () => {
    renderCard();
    expect(await screen.findByText('Осталось 1 613 ккал и 129 г белка.')).toBeTruthy();
    expect(
      screen.getByText(
        'Например: Куриная грудка отварная 200 г + Гречка отварная 200 г — 526 ккал, 68 г белка',
      ),
    ).toBeTruthy();
    // The device's time goes with the date.
    expect(calls[0].url).toMatch(/idea\?date=2026-10-28&localTime=\d\d%3A\d\d/);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Добавить в «Ужин»' }));
    await waitFor(() =>
      expect(calls.filter((c) => c.method === 'POST' && c.url.endsWith('/entries'))).toHaveLength(
        2,
      ),
    );
    expect(calls.filter((c) => c.url.endsWith('/entries')).map((c) => c.body)).toMatchObject([
      { mealId: 'dinner', foodId: 'chicken', grams: 200, date: '2026-10-28' },
      { mealId: 'dinner', foodId: 'buckwheat', grams: 200, date: '2026-10-28' },
    ]);
  });

  it('«×» closes it for the day', async () => {
    renderCard();
    await screen.findByText(/^Например/);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Закрыть' }));
    expect(screen.queryByText(/^Например/)).toBeNull();
    await waitFor(() =>
      expect(calls.find((c) => c.url.endsWith('/dismiss'))?.body).toEqual({ date: '2026-10-28' }),
    );
  });

  it('no idea — nothing shown', async () => {
    answer = null;
    renderCard();
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(screen.queryByRole('heading', { name: 'Идея под остаток' })).toBeNull();
  });
});
