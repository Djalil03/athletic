import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { sessionStore } from '@/entities/session';
import { logout } from '@/shared/api';

/** Revokes the refresh token (best effort), forgets the session and cached data. */
export function useSignOut() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  return async () => {
    const s = sessionStore.get();
    if (s) await logout({ refreshToken: s.refreshToken }).catch(() => undefined);
    sessionStore.set(null);
    qc.clear();
    await navigate({ to: '/login' });
  };
}
