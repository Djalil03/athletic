import { Link, Outlet } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Badge, Logo, Toaster } from '@/shared/ui';
import { ProfileMenu } from './ProfileMenu';

/**
 * The admin area frame: wider than the app (a laptop tool first), the same look but calmer.
 * Exercises and programmes as tabs; the way back to training, theme, language and sign out
 * are in the profile menu.
 */
export function AdminShell() {
  const { t } = useTranslation();
  const tab =
    'label shrink-0 rounded-pill px-4 py-2 text-ink-muted transition-colors hover:text-ink';
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 pb-16 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 py-5">
        <div className="flex items-center gap-3">
          <Link to="/" aria-label="Athletic">
            <Logo />
          </Link>
          <Badge>{t('adminUi.title')}</Badge>
        </div>
        <ProfileMenu />
      </header>
      <nav className="mb-6 flex max-w-full gap-1 self-start overflow-x-auto rounded-pill bg-surface-sunken p-1">
        <Link
          to="/admin/exercises"
          className={tab}
          activeProps={{ className: 'bg-surface !text-ink shadow-sm' }}
        >
          {t('adminUi.exercises')}
        </Link>
        <Link
          to="/admin/programs"
          className={tab}
          activeProps={{ className: 'bg-surface !text-ink shadow-sm' }}
        >
          {t('adminUi.programs')}
        </Link>
        <Link
          to="/admin/foods"
          className={tab}
          activeProps={{ className: 'bg-surface !text-ink shadow-sm' }}
        >
          {t('adminUi.foods')}
        </Link>
        <Link
          to="/admin/users"
          className={tab}
          activeProps={{ className: 'bg-surface !text-ink shadow-sm' }}
        >
          {t('adminUi.users')}
        </Link>
      </nav>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      <Toaster />
    </div>
  );
}
