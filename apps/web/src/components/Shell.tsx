import { LOCALES } from '@athletic/core';
import { useQueryClient } from '@tanstack/react-query';
import { Link, Outlet, useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { auth } from '../api/http';
import { logout } from '../api/generated/auth/auth';
import { currentLocale } from '../i18n';
import { isAdmin, useSession } from '../lib/session';

export function LanguageSelect() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  return (
    <select
      aria-label="Language"
      value={currentLocale()}
      onChange={async (e) => {
        await i18n.changeLanguage(e.target.value);
        void qc.invalidateQueries();
      }}
      className="h-9 rounded-full border border-rail bg-transparent px-3 text-sm text-dust"
    >
      {LOCALES.map((l) => (
        <option key={l} value={l}>
          {t(`language.${l}`)}
        </option>
      ))}
    </select>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <circle cx="16" cy="16" r="15" fill="var(--color-plate-red)" />
        <circle
          cx="16"
          cy="16"
          r="9"
          fill="none"
          stroke="var(--color-floor)"
          strokeWidth="2"
          opacity=".35"
        />
        <circle cx="16" cy="16" r="3.2" fill="var(--color-floor)" />
      </svg>
      <span className="font-display text-lg font-bold tracking-tight">Athletic</span>
    </span>
  );
}

export function Shell() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const session = useSession();

  const signOut = async () => {
    const s = auth.get();
    if (s) await logout({ refreshToken: s.refreshToken }).catch(() => undefined);
    auth.set(null);
    qc.clear();
    await navigate({ to: '/login' });
  };

  const tab = 'rounded-full px-4 py-2 text-sm text-dust hover:text-chalk';
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 pb-16 sm:px-6">
      <header className="flex items-center justify-between gap-3 py-5">
        <Link to="/" aria-label="Athletic">
          <Logo />
        </Link>
        <div className="flex items-center gap-3">
          {isAdmin(session) && (
            <Link
              to="/admin"
              className="text-sm text-dust hover:text-chalk"
              activeProps={{ className: '!text-chalk' }}
            >
              {t('nav.admin')}
            </Link>
          )}
          <LanguageSelect />
          <button onClick={signOut} className="text-sm text-dust hover:text-chalk">
            {t('nav.signOut')}
          </button>
        </div>
      </header>
      <nav className="mb-6 flex gap-1 rounded-full bg-mat p-1 self-start">
        <Link
          to="/"
          className={tab}
          activeOptions={{ exact: true }}
          activeProps={{ className: 'bg-mat-raised !text-chalk' }}
        >
          {t('nav.today')}
        </Link>
        <Link
          to="/programs"
          className={tab}
          activeProps={{ className: 'bg-mat-raised !text-chalk' }}
        >
          {t('nav.programs')}
        </Link>
      </nav>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
    </div>
  );
}
