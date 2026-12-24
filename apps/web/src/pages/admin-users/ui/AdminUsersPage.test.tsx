import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionStore } from '@/entities/session';
import { AdminUsersPage } from './AdminUsersPage';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const me = {
  id: 'boss',
  email: 'boss@example.com',
  displayName: 'Босс',
  locale: 'ru',
  role: 'admin',
  gymEquipment: null,
  dumbbellStep: 2,
  waterGoalMl: null,
} as const;
const LIST = {
  more: false,
  items: [
    {
      id: 'boss',
      displayName: 'Босс',
      email: 'boss@example.com',
      role: 'admin',
      createdAt: '2026-10-01T08:00:00.000Z',
      lastWorkoutOn: '2026-12-20',
    },
    {
      id: 'anya',
      displayName: 'Аня',
      email: 'anya@example.com',
      role: 'user',
      createdAt: '2026-11-15T08:00:00.000Z',
      lastWorkoutOn: null,
    },
  ],
};

let urls: { method: string; url: string }[] = [];
let roleAnswer = () => new Response(null, { status: 204 });
beforeEach(() => {
  urls = [];
  sessionStore.set({ accessToken: 't', refreshToken: 'r', user: me });
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      urls.push({ method, url });
      if (url.includes('/password-link'))
        return Promise.resolve(
          json({ token: 'secret-token', expiresAt: '2026-12-25T10:00:00.000Z' }),
        );
      if (url.endsWith('/role')) return Promise.resolve(roleAnswer());
      return Promise.resolve(json(LIST));
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  sessionStore.set(null);
});

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdminUsersPage />
    </QueryClientProvider>,
  );

describe('AdminUsersPage (task 064)', () => {
  it('who, the role, when they came and last trained — and a link that is shown once', async () => {
    renderPage();
    const row = (await screen.findByText('Аня')).closest('li')!;
    expect(within(row).getByText('anya@example.com')).toBeTruthy();
    expect(row.textContent).toContain('тренировок ещё нет');
    const boss = screen.getByText('Босс').closest('li')!;
    expect(boss.textContent).toContain('Администратор');
    expect(boss.textContent).toContain('последняя тренировка');

    const u = userEvent.setup();
    await u.click(within(row).getByRole('button', { name: 'Ссылка для нового пароля' }));
    const dialog = await screen.findByRole('dialog');
    const field = within(dialog).getByLabelText<HTMLInputElement>('Ссылка');
    expect(field.value).toBe(`${window.location.origin}/reset/secret-token`);
    expect(dialog.textContent).toContain('24 часа');
  });

  it('a role is changed by a button; the last administrator is told no in words', async () => {
    renderPage();
    const u = userEvent.setup();
    await u.click(await screen.findByRole('button', { name: /Аня: Сделать администратором/ }));
    await waitFor(() =>
      expect(urls.some((c) => c.method === 'PUT' && c.url.endsWith('/anya/role'))).toBe(true),
    );

    roleAnswer = () => json({ message: 'last_admin' }, 409);
    await u.click(screen.getByRole('button', { name: /Босс: Снять роль администратора.*это ты/ }));
    expect(await screen.findByText(/последний администратор/)).toBeTruthy();
  });

  it('the search goes to the API', async () => {
    renderPage();
    const u = userEvent.setup();
    await u.type(await screen.findByLabelText('Имя или почта'), 'ан');
    await waitFor(() => expect(urls.some((c) => c.url.includes('q=%D0%B0%D0%BD'))).toBe(true));
  });
});
