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
import type { ExerciseCardDto } from '@/shared/api';
import { OwnExerciseActions } from './OwnExerciseActions';

const card: ExerciseCardDto = {
  id: 'own-1',
  slug: 'own-1',
  name: 'Жим штанги лёжа',
  technique: null,
  equipment: [],
  primaryMuscles: ['chest'],
  secondaryMuscles: [],
  movements: [],
  bodyweightLoaded: false,
  repTolerance: 1,
  category: 'strength',
  level: null,
  mechanic: null,
  force: null,
  images: [],
  aliases: [],
  translationStatus: 'reviewed',
  own: true,
  steps: [],
  similarTo: { id: 'bench', slug: 'bench-press', name: 'Жим штанги лёжа' },
};

let calls: { method: string; body: unknown }[] = [];
function serve(deleteStatus: number) {
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((_url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push({ method, body: init?.body ? JSON.parse(init.body as string) : null });
      const json = (body: unknown, status = 200) =>
        Promise.resolve(new Response(body === null ? null : JSON.stringify(body), { status }));
      if (method === 'DELETE')
        return deleteStatus === 204
          ? json(null, 204)
          : json({ statusCode: 409, message: 'exercise_in_use' }, 409);
      if (method === 'PATCH') return json({ ...card, hidden: true });
      return json({ items: [], nextCursor: null });
    }),
  );
}
afterEach(() => vi.unstubAllGlobals());

const renderActions = (c: ExerciseCardDto = card) => {
  const onGone = vi.fn();
  const root = createRootRoute({
    component: () => <OwnExerciseActions card={c} onGone={onGone} />,
  });
  const router = createRouter({ routeTree: root, history: createMemoryHistory() });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return onGone;
};

describe('OwnExerciseActions (task 028)', () => {
  it('«Есть в каталоге» links the shared one', async () => {
    serve(204);
    renderActions();
    expect(
      (await screen.findByRole('link', { name: 'Жим штанги лёжа' })).getAttribute('href'),
    ).toBe('/exercises/bench-press');
  });

  it('without history it is deleted', async () => {
    serve(204);
    const onGone = renderActions();
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Удалить' }));
    await waitFor(() => expect(onGone).toHaveBeenCalled());
    expect(calls.map((c) => c.method)).toContain('DELETE');
  });

  it('with history: «удалить нельзя» and «Скрыть» hides it from the search', async () => {
    serve(409);
    const onGone = renderActions();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Удалить' }));
    expect(await screen.findByText(/удалить нельзя/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Удалить' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Скрыть' }));
    await waitFor(() => expect(onGone).toHaveBeenCalled());
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ hidden: true });
  });
});
