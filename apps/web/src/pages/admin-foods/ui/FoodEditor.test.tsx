import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminFoodDto } from '@/shared/api';
import { FoodEditor } from './FoodEditor';

const food: AdminFoodDto = {
  id: 'f1',
  updatedAt: '2026-12-01T10:00:00.000Z',
  slug: 'plov',
  type: 'dish',
  source: 'athletic',
  ownerId: null,
  barcode: null,
  brand: null,
  kcal: 193,
  protein: 8,
  fat: 9,
  carbs: 20,
  measures: [{ key: 'portion', grams: 300 }],
  hidden: false,
  mismatch: false,
  translations: [{ locale: 'ru', name: 'Плов', aliases: [], status: 'reviewed' }],
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

type Call = { url: string; method: string; body: Record<string, unknown> | null };
const calls: Call[] = [];

function serve(putAnswers: Response[] = []) {
  const queue = [...putAnswers];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push({
        url,
        method,
        body: typeof init?.body === 'string' ? (JSON.parse(init.body) as Call['body']) : null,
      });
      if (method === 'PUT') return Promise.resolve(queue.shift() ?? json(food));
      return Promise.resolve(json({ ...food, updatedAt: '2026-12-02T10:00:00.000Z' }));
    }),
  );
}

function renderEditor() {
  const root = createRootRoute({
    component: () => (
      <FoodEditor food={food} onSaved={() => undefined} onDeleted={() => undefined} />
    ),
  });
  const router = createRouter({
    routeTree: root,
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  calls.length = 0;
});

describe('FoodEditor: buttons that are not «Сохранить» do not save (task 063)', () => {
  it('«Удалить» and «Добавить меру» send nothing', async () => {
    serve();
    renderEditor();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Добавить меру' }));
    await user.click(screen.getByRole('button', { name: 'Удалить' }));
    expect(screen.getByRole('button', { name: /Удалить «Плов» навсегда/ })).toBeTruthy();
    expect(calls.filter((c) => c.method !== 'GET')).toEqual([]);
  });

  it('«Сохранить» sends the version the form was opened with', async () => {
    serve();
    renderEditor();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Добавить меру' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true));
    expect(calls.find((c) => c.method === 'PUT')?.body).toMatchObject({
      expectedUpdatedAt: '2026-12-01T10:00:00.000Z',
    });
  });
});

describe('FoodEditor: someone saved first (task 063)', () => {
  it('409 asks; «Записать мою» saves over the version that is there now', async () => {
    serve([json({ message: 'changed_meanwhile', statusCode: 409 }, 409)]);
    renderEditor();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Добавить меру' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(
      await screen.findByRole('dialog', { name: 'Пока ты правил, запись изменили' }),
    ).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Записать мою' }));
    await waitFor(() => expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(2));
    expect(calls.filter((c) => c.method === 'PUT')[1]?.body).toMatchObject({
      expectedUpdatedAt: '2026-12-02T10:00:00.000Z',
    });
  });

  it('«Открыть новую версию» loads what is saved and sends no save', async () => {
    serve([json({ message: 'changed_meanwhile', statusCode: 409 }, 409)]);
    renderEditor();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Добавить меру' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await user.click(await screen.findByRole('button', { name: 'Открыть новую версию' }));
    await waitFor(() =>
      expect(calls.some((c) => c.method === 'GET' && c.url.endsWith('/admin/foods/f1'))).toBe(true),
    );
    expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(1);
  });
});
