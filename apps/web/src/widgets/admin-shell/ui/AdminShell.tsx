import { Link, Outlet } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Logo, Toaster } from '@/shared/ui';
import { ProfileMenu } from './ProfileMenu';

/**
 * The admin area frame: wider than the app (a laptop tool first), the same look but calmer.
 * Exercises and programmes as tabs; the way back to training, theme, language and sign out
 * are in the profile menu.
 */
export function AdminShell() {
  const { t } = useTranslation();
  const tab = 'rounded-full px-4 py-2 text-sm text-dust hover:text-chalk';
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 pb-16 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 py-5">
        <div className="flex items-center gap-3">
          <Link to="/" aria-label="Athletic">
            <Logo />
          </Link>
          <span className="rounded-full border border-rail px-3 py-1 text-xs text-dust">
            {t('adminUi.title')}
          </span>
        </div>
        <ProfileMenu />
      </header>
      <nav className="mb-6 flex gap-1 self-start rounded-full bg-mat p-1">
        <Link
          to="/admin/exercises"
          className={tab}
          activeProps={{ className: 'bg-mat-raised !text-chalk' }}
        >
          {t('adminUi.exercises')}
        </Link>
        <Link
          to="/admin/programs"
          className={tab}
          activeProps={{ className: 'bg-mat-raised !text-chalk' }}
        >
          {t('adminUi.programs')}
        </Link>
      </nav>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      <Toaster />
    </div>
  );
}
