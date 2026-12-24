import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSession } from '@/entities/session';
import {
  getListUsersQueryKey,
  useIssuePasswordLink,
  useListUsers,
  useSetUserRole,
  type AdminUserDto,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText } from '@/shared/lib';
import { Badge, Button, ErrorNote, Skeleton, TextField, toast } from '@/shared/ui';
import { PasswordLinkSheet } from './PasswordLinkSheet';

const LOCALE_TAG = { ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' } as const;
const dayOf = (iso: string, locale: string) =>
  new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/**
 * «Пользователи» of the admin area (task 064): name, address, role, the day of registration, the
 * day of the last workout, a search. A link for a new password; the role. Nothing of what anyone
 * trained or ate is on this page.
 */
export function AdminUsersPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const me = useSession();
  const locale = LOCALE_TAG[currentLocale()];
  const [q, setQ] = useState('');
  const [offset, setOffset] = useState(0);
  const params = { ...(q.trim() ? { q: q.trim() } : {}), offset };
  const list = useListUsers(params);
  const link = useIssuePasswordLink();
  const role = useSetUserRole();
  const [shown, setShown] = useState<{ name: string; url: string; expiresAt: string } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const issue = async (u: AdminUserDto) => {
    setFailure(null);
    const res = await link.mutateAsync({ id: u.id }).catch((e: unknown) => {
      setFailure(errorText(t, e));
      return null;
    });
    if (res)
      setShown({
        name: u.displayName,
        url: `${window.location.origin}/reset/${res.token}`,
        expiresAt: res.expiresAt,
      });
  };
  const setRole = async (u: AdminUserDto, next: 'user' | 'admin') => {
    setFailure(null);
    const done = await role
      .mutateAsync({ id: u.id, data: { role: next } })
      .then(() => true)
      .catch((e: unknown) => {
        setFailure(errorText(t, e));
        return false;
      });
    if (!done) return;
    toast(t('adminUsers.roleChanged'));
    await qc.invalidateQueries({ queryKey: getListUsersQueryKey().slice(0, 1) });
  };

  const items = list.data?.items ?? [];
  return (
    <div className="flex flex-col gap-4">
      <h1 className="title m-0">{t('adminUsers.title')}</h1>
      <TextField
        label={t('adminUsers.search')}
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOffset(0);
        }}
        autoComplete="off"
        className="max-w-md"
      />
      {failure && <ErrorNote>{failure}</ErrorNote>}
      {list.isPending ? (
        <Skeleton className="h-40" label={t('adminUsers.title')} />
      ) : list.isError ? (
        <ErrorNote>{errorText(t, list.error)}</ErrorNote>
      ) : items.length === 0 ? (
        <p className="body m-0 text-ink-muted">{t('adminUsers.empty')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {items.map((u) => {
            const self = u.id === me?.user.id;
            return (
              <li
                key={u.id}
                className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="heading min-w-0 truncate">{u.displayName}</span>
                    {u.role === 'admin' && <Badge>{t('adminUsers.roleAdmin')}</Badge>}
                  </div>
                  <span className="body-sm min-w-0 break-all text-ink-muted">{u.email}</span>
                  <span className="body-sm text-ink-muted">
                    {t('adminUsers.registered', { date: dayOf(u.createdAt, locale) })} ·{' '}
                    {u.lastWorkoutOn
                      ? t('adminUsers.lastWorkout', { date: dayOf(u.lastWorkoutOn, locale) })
                      : t('adminUsers.noWorkouts')}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    disabled={link.isPending}
                    onClick={() => void issue(u)}
                  >
                    {t('adminUsers.passwordLink')}
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={role.isPending}
                    onClick={() => void setRole(u, u.role === 'admin' ? 'user' : 'admin')}
                    aria-label={`${u.displayName}: ${
                      u.role === 'admin' ? t('adminUsers.removeAdmin') : t('adminUsers.makeAdmin')
                    }${self ? ` (${t('adminUsers.you')})` : ''}`}
                  >
                    {u.role === 'admin' ? t('adminUsers.removeAdmin') : t('adminUsers.makeAdmin')}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {list.data?.more && (
        <Button variant="secondary" className="self-start" onClick={() => setOffset(offset + 50)}>
          {t('adminUsers.next')}
        </Button>
      )}
      {offset > 0 && (
        <Button
          variant="ghost"
          className="self-start"
          onClick={() => setOffset(Math.max(0, offset - 50))}
        >
          {t('adminUsers.back')}
        </Button>
      )}
      {shown && (
        <PasswordLinkSheet
          open
          onOpenChange={(open) => {
            if (!open) setShown(null);
          }}
          name={shown.name}
          url={shown.url}
          expiresAt={shown.expiresAt}
          locale={locale}
        />
      )}
    </div>
  );
}
