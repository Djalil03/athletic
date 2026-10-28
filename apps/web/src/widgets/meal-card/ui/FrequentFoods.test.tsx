import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FoodDto, FrequentFoodDto } from '@/shared/api';
import { Toaster } from '@/shared/ui';
import { FrequentFoods } from './FrequentFoods';

const food = (id: string, name: string, kcal: number): FoodDto => ({
  id,
  type: 'product',
  source: 'athletic',
  name,
  brand: null,
  barcode: null,
  kcal,
  protein: 10,
  fat: 5,
  carbs: 1,
  measures: [{ key: 'piece', grams: 55 }],
  translationStatus: 'reviewed',
  own: false,
  recent: false,
  attribution: null,
});
const FREQUENT: FrequentFoodDto[] = [
  {
    food: food('kefir', 'Кефир 1 %', 40),
    pinId: 'pin-kefir',
    grams: 250,
    measureKey: 'cup',
    measureAmount: 1,
    kcal: 100,
  },
  {
    food: food('egg', 'Яйцо куриное', 157),
    pinId: null,
    grams: 110,
    measureKey: 'piece',
    measureAmount: 2,
    kcal: 173,
  },
];

let calls: { method: string; url: string; body: unknown }[] = [];
let list: FrequentFoodDto[] = FREQUENT;
beforeEach(() => {
  calls = [];
  list = FREQUENT;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push({ method, url, body: init?.body ? JSON.parse(init.body as string) : null });
      const json = (body: unknown, status = 200) =>
        Promise.resolve(
          new Response(body === null ? null : JSON.stringify(body), {
            status,
            headers: { 'content-type': 'application/json' },
          }),
        );
      if (url.includes('/frequent')) return json(list);
      if (method === 'POST' && url.endsWith('/entries')) return json({ id: 'entry-1' }, 201);
      if (method === 'POST' && url.endsWith('/pins')) return json({ id: 'pin-egg' }, 201);
      if (method === 'DELETE') return json(null, 204);
      return json(null);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const renderRow = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FrequentFoods mealId="breakfast" mealTitle="Завтрак" date="2026-10-28" />
      <Toaster />
    </QueryClientProvider>,
  );
const chip = (name: RegExp) => screen.getByRole('button', { name });

describe('FrequentFoods (task 054, SPEC app-v2 N1)', () => {
  it('a tap writes last time’s amount («2 шт»), a toast offers «Отменить» which deletes it', async () => {
    renderRow();
    await screen.findByText('Яйцо куриное');
    const user = userEvent.setup();
    await user.click(chip(/^Добавить Яйцо куриное/));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    const post = calls.find((c) => c.method === 'POST')!;
    expect(post.url).toBe('/api/me/nutrition/entries');
    expect(post.body).toMatchObject({
      date: '2026-10-28',
      mealId: 'breakfast',
      foodId: 'egg',
      measureKey: 'piece',
      amount: 2,
    });
    expect(await screen.findByText('+ Яйцо куриное · 173 ккал')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    await waitFor(() =>
      expect(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/entries/entry-1'))).toBe(
        true,
      ),
    );
  });

  it('pinned first with a pin; a long press pins, the context menu unpins — no entry written', async () => {
    renderRow();
    await screen.findByText('Яйцо куриное');
    expect(chip(/^Добавить Кефир/).getAttribute('aria-description')).toBe(
      'Закреплено; долгое нажатие — открепить',
    );
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      fireEvent.pointerDown(chip(/^Добавить Яйцо/));
      vi.advanceTimersByTime(600);
      fireEvent.pointerUp(chip(/^Добавить Яйцо/));
      fireEvent.click(chip(/^Добавить Яйцо/));
    } finally {
      vi.useRealTimers();
    }
    await waitFor(() => expect(calls.some((c) => c.url.endsWith('/pins'))).toBe(true));
    expect(calls.find((c) => c.url.endsWith('/pins'))?.body).toEqual({
      mealId: 'breakfast',
      foodId: 'egg',
    });
    fireEvent.contextMenu(chip(/^Добавить Кефир/));
    await waitFor(() =>
      expect(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/pins/pin-kefir'))).toBe(
        true,
      ),
    );
    expect(calls.some((c) => c.url.endsWith('/entries'))).toBe(false);
  });

  it('nothing written in this meal and nothing pinned — no row', async () => {
    list = [];
    renderRow();
    await waitFor(() => expect(calls.some((c) => c.url.includes('/frequent'))).toBe(true));
    expect(screen.queryByRole('list', { name: 'Частое: Завтрак' })).toBeNull();
  });
});
