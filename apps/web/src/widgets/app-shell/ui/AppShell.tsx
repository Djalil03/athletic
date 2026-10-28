import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { cn } from '@/shared/lib';
import { Logo, Toaster } from '@/shared/ui';
import { BottomNav } from './BottomNav';
import { ProfileMenu } from './ProfileMenu';

/**
 * The signed-in frame: a 640px column (Today: two columns from lg, task 053); the mark and the
 * profile menu on top; the sections in a glass bar at the bottom on phones and in the header from
 * md up. Pages put their sticky action bar at `bottom-(--nav-h)` so it sits above the bar.
 */
export function AppShell() {
  const wide = useRouterState({ select: (s) => s.location.pathname === '/' });
  return (
    <div
      className={cn(
        'mx-auto flex min-h-dvh max-w-[640px] flex-col px-4 pb-[calc(var(--nav-h)+var(--space-6))] [--nav-h:calc(72px+env(safe-area-inset-bottom))] md:[--nav-h:0px]',
        wide && 'lg:max-w-[1040px]',
      )}
    >
      <header className="flex items-center justify-between gap-3 py-4">
        <Link to="/" aria-label="Athletic" className="rounded-md">
          <Logo />
        </Link>
        <BottomNav className="hidden md:block" />
        <ProfileMenu />
      </header>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      <BottomNav className="fixed inset-x-0 bottom-0 z-30 rounded-t-xl bg-glass px-2 pt-2 pb-[calc(var(--space-2)+env(safe-area-inset-bottom))] shadow-lg [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)] md:hidden" />
      <Toaster />
    </div>
  );
}
