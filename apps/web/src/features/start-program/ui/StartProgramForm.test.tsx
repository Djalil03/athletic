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
import type { ProgramDetailDto } from '@/shared/api';
import { StartProgramForm } from './StartProgramForm';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const lift = (id: string, name: string, bodyweightLoaded: boolean) => ({
  id: `slot-${id}`,
  position: 0,
  role: 'main',
  exercise: { id, name, bodyweightLoaded },
  alternatives: [],
  groupId: null,
  modifiers: null,
  rules: {
    strength: {
      type: 'repWave',
      sets: 4,
      weeks: [{ reps: [5, 5] }, { reps: [3, 3] }, { reps: [2, 2] }, { deload: true }],
    },
  },
});

const program = {
  id: 'p1',
  slug: 'streetlifting',
  name: 'Стритлифтинг',
  variants: ['strength'],
  sessions: [
    {
      id: 's1',
      key: 'a',
      position: 0,
      name: 'День А',
      exercises: [lift('pullup', 'Подтягивания', true), lift('squat', 'Присед', false)],
    },
  ],
} as unknown as ProgramDetailDto;

let started: Record<string, unknown> | null = null;

function serve(startAnswer: Response = json({}, 201)) {
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url, init) => {
    if (url.endsWith('/api/me/programs') && init?.method === 'POST') {
      started = JSON.parse(init.body as string) as Record<string, unknown>;
      return Promise.resolve(startAnswer);
    }
    return Promise.resolve(json({ gymEquipment: null }));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderForm() {
  const root = createRootRoute({ component: () => <StartProgramForm program={program} /> });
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
  started = null;
});

const input = (name: RegExp | string) => screen.getByLabelText<HTMLInputElement>(name);

describe('StartProgramForm: a half-filled set (task 062)', () => {
  it('weight without reps: the error is at the reps, nothing is sent, the weight stays', async () => {
    serve();
    renderForm();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/Вес тела/), '80');
    await user.type(input(/Присед: Вес/), '100');
    await user.click(screen.getByRole('button', { name: /Начать/ }));

    expect(await screen.findByText('Укажи повторения или очисти вес')).toBeTruthy();
    expect(input(/Присед: повт/).getAttribute('aria-invalid')).toBe('true');
    expect(input(/Присед: Вес/).value).toBe('100');
    expect(input(/Вес тела/).value).toBe('80');
    expect(started).toBeNull();
  });

  it('reps without weight: the error is at the weight', async () => {
    serve();
    renderForm();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/Вес тела/), '80');
    await user.type(input(/Присед: повт/), '5');
    await user.click(screen.getByRole('button', { name: /Начать/ }));
    expect(await screen.findByText('Укажи вес или очисти повторения')).toBeTruthy();
    expect(input(/Присед: Вес/).getAttribute('aria-invalid')).toBe('true');
    expect(started).toBeNull();
  });

  it('both empty: that lift has no 1RM and the start goes on', async () => {
    serve();
    renderForm();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/Вес тела/), '80');
    await user.click(screen.getByRole('button', { name: /Начать/ }));
    await waitFor(() => expect(started).not.toBeNull());
    expect(started).toMatchObject({ bodyweightKg: 80, oneRepMaxes: [] });
  });
});

describe('StartProgramForm: the body weight (task 062)', () => {
  it('10 kg: «Вес тела — от 20 до 300 кг» at the field, nothing is sent, the value stays', async () => {
    serve();
    renderForm();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/Вес тела/), '10');
    await user.click(screen.getByRole('button', { name: /Начать/ }));
    expect(await screen.findByText('Вес тела — от 20 до 300 кг')).toBeTruthy();
    expect(input(/Вес тела/).value).toBe('10');
    expect(started).toBeNull();
  });

  it('a server answer with the field is shown at it, in Russian', async () => {
    serve(
      json(
        {
          message: 'validation_failed',
          fields: [{ field: 'bodyweightKg', rule: 'max', min: 20, max: 300 }],
        },
        400,
      ),
    );
    renderForm();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/Вес тела/), '80');
    await user.click(screen.getByRole('button', { name: /Начать/ }));
    expect(await screen.findByText('Вес тела — от 20 до 300 кг')).toBeTruthy();
    expect(input(/Вес тела/).value).toBe('80');
  });
});
