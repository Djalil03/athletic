import { Link, Outlet } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { isAdmin, useSession } from '@/entities/session';
import { useSignOut } from '@/features/auth';
import { LanguageSelect } from '@/features/select-language';
import { Logo } from '@/shared/ui';

/** Header (logo, admin link, language, sign out) + tabs around the signed-in pages. */
export function AppShell() {
  const { t } = useTranslation();
  const session = useSession();
  const signOut = useSignOut();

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
