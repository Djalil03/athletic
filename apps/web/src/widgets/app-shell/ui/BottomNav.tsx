import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib';
import { NAV_ITEMS } from '../config/nav';

/**
 * The sections: a glass bar at the bottom on phones (thumb reach), a row in the header from
 * md up. The active one carries aria-current="page" (set by the router's Link).
 */
export function BottomNav({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('nav.sections')} className={className}>
      <ul className="m-0 flex list-none p-0 md:gap-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon, exact }) => (
          <li key={to} className="flex-1 md:flex-none">
            <Link
              to={to}
              activeOptions={{ exact }}
              className={cn(
                'group flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-ink-muted transition-colors duration-(--duration-fast) hover:text-ink',
                'md:min-h-10 md:flex-row md:gap-2 md:rounded-pill md:px-4',
                'aria-[current=page]:text-ink md:aria-[current=page]:bg-surface-sunken',
              )}
            >
              <Icon size={22} strokeWidth={2.2} aria-hidden className="md:size-5" />
              <span className="text-[13px] leading-4 font-medium group-aria-[current=page]:font-bold md:text-sm">
                {t(label)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
