import { useSyncExternalStore } from 'react';
import { auth, type Session } from '../api/http';

/** Current session; re-renders on sign-in, sign-out and token refresh (the role may change then). */
export const useSession = (): Session | null =>
  useSyncExternalStore((onChange) => auth.subscribe(onChange), auth.get);

export const isAdmin = (session: Session | null) => session?.user.role === 'admin';
