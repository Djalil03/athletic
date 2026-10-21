import type { AuthResponseDto } from './generated/model';

/**
 * Fetch wrapper used by every generated API call (orval mutator):
 * adds the access token and locale, refreshes the token once on 401, parses JSON or empty bodies.
 * The tokens are kept by the session entity; the app connects it with bindAuth().
 */

const BASE = import.meta.env.VITE_API_URL ?? '';

export interface AuthBinding {
  accessToken(): string | null;
  refreshToken(): string | null;
  /** After a refresh attempt: the new tokens, or null when the session is over. */
  update(response: AuthResponseDto | null): void;
}

let auth: AuthBinding = {
  accessToken: () => null,
  refreshToken: () => null,
  update: () => undefined,
};
export const bindAuth = (binding: AuthBinding) => {
  auth = binding;
};

let locale = 'ru';
export const setApiLocale = (value: string) => {
  locale = value;
};

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(
      typeof body === 'object' && body && 'message' in body
        ? String(body.message)
        : `HTTP ${status}`,
    );
  }
}

let refreshing: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  const refreshToken = auth.refreshToken();
  if (!refreshToken) return false;
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${BASE}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        auth.update(null);
        return false;
      }
      auth.update((await res.json()) as AuthResponseDto);
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

async function parse(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function http<T>(url: string, init: RequestInit = {}): Promise<T> {
  const doFetch = () => {
    const headers = new Headers(init.headers);
    headers.set('accept-language', locale);
    if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
    const token = auth.accessToken();
    if (token) headers.set('authorization', `Bearer ${token}`);
    return fetch(`${BASE}${url}`, { ...init, headers });
  };

  let res = await doFetch();
  if (res.status === 401 && auth.accessToken() && !url.includes('/auth/')) {
    if (await refreshSession()) res = await doFetch();
  }
  const body = await parse(res);
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}

export default http;
