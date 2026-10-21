import { Link, Outlet } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Logo } from '@/shared/ui';
import { ProfileMenu } from './ProfileMenu';

/** Header (the mark, the profile menu) + tabs around the signed-in pages. */
export function AppShell() {
  const { t } = useTranslation();

  const tab = 'rounded-full px-4 py-2 text-sm text-dust hover:text-chalk';
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 pb-16 sm:px-6">
      <header className="flex items-center justify-between gap-3 py-5">
        <Link to="/" aria-label="Athletic">
          <Logo />
        </Link>
        <ProfileMenu />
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
