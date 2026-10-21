import type { AuthResponseDto } from './generated/model';

/**
 * Fetch wrapper used by every generated API call (orval mutator):
 * adds the access token and locale, refreshes the token once on 401, parses JSON or empty bodies.
 */

const STORAGE_KEY = 'athletic.session';
const BASE = import.meta.env.VITE_API_URL ?? '';

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: AuthResponseDto['user'];
}

type Listener = (session: Session | null) => void;
const listeners = new Set<Listener>();

function read(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

let session: Session | null = read();

export const auth = {
  get: () => session,
  set(next: Session | null) {
    session = next;
    try {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* private mode: keep the session in memory only */
    }
    listeners.forEach((l) => l(next));
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  fromResponse: (r: AuthResponseDto): Session => ({
    accessToken: r.accessToken,
    refreshToken: r.refreshToken,
    user: r.user,
  }),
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
  const current = session;
  if (!current) return false;
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${BASE}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      if (!res.ok) {
        auth.set(null);
        return false;
      }
      auth.set(auth.fromResponse((await res.json()) as AuthResponseDto));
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
    if (session) headers.set('authorization', `Bearer ${session.accessToken}`);
    return fetch(`${BASE}${url}`, { ...init, headers });
  };

  let res = await doFetch();
  if (res.status === 401 && session && !url.includes('/auth/')) {
    if (await refreshSession()) res = await doFetch();
  }
  const body = await parse(res);
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}

export default http;
