import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ResetPasswordForm } from './ResetPasswordForm';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function renderForm(token: string) {
  const root = createRootRoute();
  const reset = createRoute({
    getParentRoute: () => root,
    path: '/',
    component: () => <ResetPasswordForm token={token} />,
  });
  const login = createRoute({
    getParentRoute: () => root,
    path: '/login',
    component: () => <p>экран входа</p>,
  });
  const router = createRouter({
    routeTree: root.addChildren([reset, login]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('ResetPasswordForm (task 064)', () => {
  it('sends the token with the new password, then the sign-in screen', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
    vi.stubGlobal('fetch', fetchMock);
    renderForm('tok-123');
    const u = userEvent.setup();
    await u.type(await screen.findByLabelText('Новый пароль'), 'brand-new-pass');
    await u.click(screen.getByRole('button', { name: 'Сохранить пароль' }));
    expect(await screen.findByText('экран входа')).toBeTruthy();
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({
      token: 'tok-123',
      password: 'brand-new-pass',
    });
  });

  it('a link that no longer works is said so; a short password is not sent', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(json({ message: 'reset_link_invalid' }, 400)));
    vi.stubGlobal('fetch', fetchMock);
    renderForm('old');
    const u = userEvent.setup();
    const field = await screen.findByLabelText('Новый пароль');
    await u.type(field, 'short');
    await u.click(screen.getByRole('button', { name: 'Сохранить пароль' }));
    expect(fetchMock).not.toHaveBeenCalled();
    await u.clear(field);
    await u.type(field, 'brand-new-pass');
    await u.click(screen.getByRole('button', { name: 'Сохранить пароль' }));
    await waitFor(() => expect(screen.getByText(/Ссылка больше не действует/)).toBeTruthy());
  });
});
