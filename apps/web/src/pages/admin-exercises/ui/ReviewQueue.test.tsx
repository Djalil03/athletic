import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminExerciseDto } from '@/shared/api';
import { ReviewQueue } from './ReviewQueue';

const exercise = (i: number, top = true): AdminExerciseDto => ({
  id: `e${String(i)}`,
  updatedAt: '2026-12-01T10:00:00.000Z',
  slug: `exercise-${String(i)}`,
  equipment: [],
  primaryMuscles: ['chest'],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded: false,
  repTolerance: 1,
  category: 'strength',
  level: 'beginner',
  mechanic: null,
  force: null,
  images: [],
  source: 'free-exercise-db',
  sourceRef: `E${String(i)}`,
  hidden: false,
  reviewPriority: top,
  missingLocales: [],
  translations: [
    {
      locale: 'en',
      name: `Exercise ${String(i)}`,
      technique: null,
      aliases: [],
      status: 'reviewed',
    },
    {
      locale: 'ru',
      name: `Черновик ${String(i)}`,
      technique: 'Шаг',
      aliases: [],
      status: 'machine',
    },
    { locale: 'kk', name: `Жоба ${String(i)}`, technique: null, aliases: [], status: 'machine' },
  ],
});

const QUEUE = Array.from({ length: 12 }, (_, i) => exercise(i + 1));
let patches: { url: string; body: Record<string, unknown> }[] = [];
function serve() {
  patches = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string, init?: RequestInit) => {
      const url = new URL(input, 'http://localhost');
      const json = (body: unknown, status = 200) =>
        Promise.resolve(
          new Response(JSON.stringify(body), {
            status,
            headers: { 'content-type': 'application/json' },
          }),
        );
      if (init?.method === 'PATCH') {
        const body = JSON.parse(init.body as string) as Record<string, unknown>;
        patches.push({ url: url.pathname, body });
        if (body.name === '')
          return json(
            { message: 'invalid_exercise', details: [{ path: 'name', code: 'required' }] },
            400,
          );
        const id = url.pathname.split('/')[4];
        const e = QUEUE.find((x) => x.id === id)!;
        return json({
          ...e,
          translations: e.translations.map((t) =>
            t.locale === 'ru' ? { ...t, ...body, status: 'reviewed' } : t,
          ),
        });
      }
      return json(QUEUE);
    }),
  );
}
afterEach(() => vi.unstubAllGlobals());

const renderQueue = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ReviewQueue />
    </QueryClientProvider>,
  );
const card = (i: number) => screen.getByRole('article', { name: `Exercise ${String(i)}` });

describe('ReviewQueue (task 029)', () => {
  it('ten in a row with the keyboard only: Ctrl+Enter marks it, the next one gets the focus', async () => {
    serve();
    renderQueue();
    const user = userEvent.setup();
    await waitFor(() =>
      expect(document.activeElement).toBe(within(card(1)).getByLabelText('Название')),
    );
    expect(screen.getByRole('status').textContent).toBe('Вычитано 0 из 12');

    // The first one with a better name and two aliases.
    await user.clear(document.activeElement as HTMLInputElement);
    await user.keyboard('Жим штанги лёжа{Tab}молотки{Enter}французский');
    await user.keyboard('{Control>}{Enter}{/Control}');
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0]).toEqual({
      url: '/api/admin/exercises/e1/translations/ru',
      body: {
        name: 'Жим штанги лёжа',
        aliases: ['молотки', 'французский'],
        technique: 'Шаг',
        status: 'reviewed',
      },
    });

    for (let i = 2; i <= 10; i++) {
      await waitFor(() =>
        expect(document.activeElement).toBe(within(card(i)).getByLabelText('Название')),
      );
      await user.keyboard('{Control>}{Enter}{/Control}');
      await waitFor(() => expect(patches).toHaveLength(i));
    }
    // Ten left the queue; the counter took them in.
    await waitFor(() => expect(screen.queryByRole('article', { name: 'Exercise 10' })).toBeNull());
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(document.activeElement).toBe(within(card(11)).getByLabelText('Название'));
  }, 15_000); // ten cards typed through: slow when the whole repo is tested at once

  it('Esc skips to the next one and puts it at the end; an error stays at the field', async () => {
    serve();
    renderQueue();
    const user = userEvent.setup();
    await waitFor(() =>
      expect(document.activeElement).toBe(within(card(1)).getByLabelText('Название')),
    );
    await user.keyboard('{Escape}');
    expect(document.activeElement).toBe(within(card(2)).getByLabelText('Название'));
    expect(screen.getAllByRole('article').at(-1)?.getAttribute('aria-label')).toBe('Exercise 1');
    expect(patches).toEqual([]);

    await user.clear(document.activeElement as HTMLInputElement);
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(await within(card(2)).findByText('Обязательное поле')).toBeTruthy();
    expect(screen.getByRole('article', { name: 'Exercise 2' })).toBeTruthy();
  });

  it('the other language has its own queue', async () => {
    serve();
    renderQueue();
    const user = userEvent.setup();
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(12));
    await user.click(screen.getByRole('radio', { name: 'Қазақша' }));
    await waitFor(() =>
      expect(within(card(1)).getByLabelText<HTMLInputElement>('Название').value).toBe('Жоба 1'),
    );
  });
});
