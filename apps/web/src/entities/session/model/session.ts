import { useSyncExternalStore } from 'react';
import type { AuthBinding, AuthResponseDto } from '@/shared/api';

/** The signed-in user and their tokens, kept in localStorage. */

const STORAGE_KEY = 'athletic.session';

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

export const sessionStore = {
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

/** How the API client reads and refreshes the tokens (connected in app/). */
export const sessionAuthBinding: AuthBinding = {
  accessToken: () => session?.accessToken ?? null,
  refreshToken: () => session?.refreshToken ?? null,
  update: (r) => sessionStore.set(r ? sessionStore.fromResponse(r) : null),
};

/** Current session; re-renders on sign-in, sign-out and token refresh (the role may change then). */
export const useSession = (): Session | null =>
  useSyncExternalStore((onChange) => sessionStore.subscribe(onChange), sessionStore.get);

export const isAdmin = (s: Session | null) => s?.user.role === 'admin';
