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
import { AuthForm } from './AuthForm';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** GET /auth/registration says whether a code is needed; POST /auth/register answers with `register`. */
function server(codeRequired: boolean, register: Response) {
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url) =>
    Promise.resolve(url.endsWith('/auth/registration') ? json({ codeRequired }) : register),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderForm(mode: 'login' | 'register') {
  const root = createRootRoute({ component: () => <AuthForm mode={mode} /> });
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

const fill = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(await screen.findByLabelText('Имя'), 'Джалиль');
  await user.type(screen.getByLabelText('Email'), 'd@example.com');
  await user.type(screen.getByLabelText(/^Пароль/), 'password123');
};

const bodyOf = (fetchMock: ReturnType<typeof server>) => {
  const call = fetchMock.mock.calls.find(([url]) => url.endsWith('/auth/register'));
  return JSON.parse(call?.[1]?.body as string) as Record<string, unknown>;
};

afterEach(() => vi.unstubAllGlobals());

describe('AuthForm: invite code (task 059)', () => {
  it('no code required: no field, the body has no inviteCode', async () => {
    const user = userEvent.setup();
    const fetchMock = server(false, json({ message: 'email_taken' }, 409));
    renderForm('register');
    await fill(user);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.queryByLabelText(/Код приглашения/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
    expect(await screen.findByText('Этот email уже зарегистрирован — войдите')).toBeTruthy();
    expect(bodyOf(fetchMock)).not.toHaveProperty('inviteCode');
  });

  it('code required: the field is there, the code is sent, a wrong one is explained', async () => {
    const user = userEvent.setup();
    const fetchMock = server(true, json({ message: 'invite_required', statusCode: 403 }, 403));
    renderForm('register');
    await fill(user);
    await user.type(await screen.findByLabelText(/Код приглашения/), ' let-me-in ');
    await user.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
    expect(await screen.findByText('Код приглашения не подошёл — проверьте его')).toBeTruthy();
    expect(bodyOf(fetchMock)).toMatchObject({ inviteCode: 'let-me-in' });
  });

  it('too many failed sign-ins: the wait in minutes, rounded up (task 060)', async () => {
    const user = userEvent.setup();
    server(
      false,
      json(
        { message: 'too_many_attempts', statusCode: 429, details: { retryAfterSeconds: 841 } },
        429,
      ),
    );
    renderForm('login');
    await user.type(await screen.findByLabelText('Email'), 'd@example.com');
    await user.type(screen.getByLabelText('Пароль'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Войти' }));
    expect(await screen.findByText('Слишком много попыток. Попробуй через 15 мин')).toBeTruthy();
  });

  it('sign-in does not ask the server about registration', async () => {
    const fetchMock = server(true, json({}));
    renderForm('login');
    expect(await screen.findByLabelText('Email')).toBeTruthy();
    expect(screen.queryByLabelText(/Код приглашения/)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('AuthForm: the name and the field errors (task 062)', () => {
  it('a name of spaces: the error at the name, nothing is sent; edges are trimmed', async () => {
    const user = userEvent.setup();
    const fetchMock = server(false, json({ message: 'email_taken' }, 409));
    renderForm('register');
    await user.type(await screen.findByLabelText('Имя'), '   ');
    await user.type(screen.getByLabelText('Email'), 'd@example.com');
    await user.type(screen.getByLabelText(/^Пароль/), 'password123');
    await user.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
    expect(await screen.findByText('Имя — обязательное поле')).toBeTruthy();
    expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/auth/register'))).toBe(false);

    await user.type(screen.getByLabelText('Имя'), ' Аня  ');
    await user.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
    await screen.findByText('Этот email уже зарегистрирован — войдите');
    expect(bodyOf(fetchMock)).toMatchObject({ displayName: 'Аня' });
  });

  it('a field the server names is shown at the field, in Russian', async () => {
    const user = userEvent.setup();
    server(
      false,
      json(
        {
          message: 'validation_failed',
          fields: [{ field: 'password', rule: 'minLength', min: 8, max: 72 }],
        },
        400,
      ),
    );
    renderForm('register');
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
    expect(await screen.findByText('Пароль — не короче 8 симв.')).toBeTruthy();
  });
});
