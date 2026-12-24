import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionStore } from '@/entities/session';
import { DeleteAccount } from './DeleteAccount';
import { NameForm } from './NameForm';
import { PasswordForm } from './PasswordForm';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const user = {
  id: 'u1',
  email: 'a@example.com',
  displayName: 'Аня',
  locale: 'ru',
  role: 'user',
  gymEquipment: null,
  dumbbellStep: 2,
  waterGoalMl: null,
} as const;

let calls: { method: string; url: string; body: Record<string, unknown> | null }[] = [];
let reply: (url: string, method: string) => Response = () => new Response(null, { status: 204 });
beforeEach(() => {
  calls = [];
  sessionStore.set({ accessToken: 'old', refreshToken: 'old-r', user });
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push({
        method,
        url,
        body: init?.body ? (JSON.parse(init.body as string) as Record<string, unknown>) : null,
      });
      return Promise.resolve(reply(url, method));
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  sessionStore.set(null);
});

const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe('account (task 064)', () => {
  it('the name: sent trimmed, the session shows the new one; an empty name asks nothing of the API', async () => {
    reply = () => json({ ...user, displayName: 'Анна' });
    wrap(<NameForm name="Аня" />);
    const u = userEvent.setup();
    const field = screen.getByLabelText('Как тебя называть');
    const save = screen.getByRole('button', { name: 'Сохранить имя' });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    await u.clear(field);
    await u.click(save);
    expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    expect(screen.getByText(/обязательное поле/)).toBeTruthy();
    await u.type(field, '  Анна ');
    await u.click(save);
    await waitFor(() => expect(sessionStore.get()?.user.displayName).toBe('Анна'));
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ displayName: 'Анна' });
  });

  it('the password: both are sent; this device takes the new tokens; a wrong one is said in words', async () => {
    reply = () => json({ message: 'wrong_password' }, 400);
    wrap(<PasswordForm />);
    const u = userEvent.setup();
    await u.type(screen.getByLabelText('Текущий пароль'), 'nope');
    await u.type(screen.getByLabelText('Новый пароль'), 'brand-new-pass');
    await u.click(screen.getByRole('button', { name: 'Сменить пароль' }));
    expect(await screen.findByText('Пароль не подошёл')).toBeTruthy();
    expect(sessionStore.get()?.accessToken).toBe('old');

    reply = () => json({ accessToken: 'new', refreshToken: 'new-r', expiresIn: 900, user });
    await u.click(screen.getByRole('button', { name: 'Сменить пароль' }));
    await waitFor(() => expect(sessionStore.get()?.accessToken).toBe('new'));
    expect(calls.at(-1)).toMatchObject({
      method: 'POST',
      body: { currentPassword: 'nope', newPassword: 'brand-new-pass' },
    });
  });

  it('a new password under eight is not sent', async () => {
    wrap(<PasswordForm />);
    const u = userEvent.setup();
    await u.type(screen.getByLabelText('Текущий пароль'), 'password123');
    await u.type(screen.getByLabelText('Новый пароль'), 'short');
    await u.click(screen.getByRole('button', { name: 'Сменить пароль' }));
    expect(calls).toEqual([]);
    expect(screen.getByText(/не короче 8/)).toBeTruthy();
  });

  it('deleting: the warning and the password first; the session is gone after it', async () => {
    reply = () => json({ message: 'wrong_password' }, 400);
    wrap(<DeleteAccount />);
    const u = userEvent.setup();
    await u.click(screen.getByRole('button', { name: /Удалить аккаунт/ }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('Удалятся все тренировки, питание');
    const confirm = screen.getByRole('button', { name: 'Удалить всё насовсем' });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    await u.type(screen.getByLabelText('Пароль, чтобы подтвердить'), 'nope');
    await u.click(confirm);
    expect(await screen.findByText('Пароль не подошёл')).toBeTruthy();
    expect(sessionStore.get()).not.toBeNull();

    reply = () => new Response(null, { status: 204 });
    await u.click(confirm);
    await waitFor(() => expect(sessionStore.get()).toBeNull());
    expect(calls.filter((c) => c.method === 'DELETE')).toHaveLength(2);
    expect(calls.at(-1)?.body).toEqual({ password: 'nope' });
  });
});
