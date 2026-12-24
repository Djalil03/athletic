import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useGetCalendar } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { cn, localIsoDate, shiftIsoDate } from '@/shared/lib';

/** Monday of the week the date is in (ISO weeks, as the strip shows them). */
const mondayOf = (iso: string) => {
  const day = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return shiftIsoDate(iso, -((day + 6) % 7));
};

/**
 * This week Monday to Sunday (task 053, SPEC app-v2 H1): today a solid circle, a dot under the
 * days with a workout (`/me/calendar`). A day gone by opens the progress feed at that day; the
 * days to come are not buttons.
 */
export function WeekDays() {
  const { t } = useTranslation();
  const locale = currentLocale();
  const today = localIsoDate();
  const from = mondayOf(today);
  const days = Array.from({ length: 7 }, (_, i) => shiftIsoDate(from, i));
  const calendar = useGetCalendar({ from, to: days[6] });
  const trained = new Set(calendar.data?.dates ?? []);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  const month = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });

  return (
    <ol className="m-0 grid list-none grid-cols-7 gap-1 p-0" aria-label={t('today.thisWeek')}>
      {days.map((d) => {
        const isToday = d === today;
        const past = d < today;
        const worked = trained.has(d);
        const name = weekday.format(new Date(`${d}T00:00:00Z`)).replace(/\.$/, '');
        // The name starts with what is shown («пн 21»), then the month: WCAG 2.5.3 (label in name).
        const label = [
          `${name} ${Number(d.slice(8))}, ${month.format(new Date(`${d}T00:00:00Z`))}`,
          worked && t('today.dayTrained'),
        ]
          .filter(Boolean)
          .join(', ');
        const inner = (
          <>
            <span className="caption text-ink-muted">{name}</span>{' '}
            <span
              className={cn(
                'label grid size-10 place-items-center rounded-pill tabular-nums',
                isToday ? 'bg-primary text-on-primary' : past ? 'text-ink' : 'text-ink-muted',
              )}
            >
              {Number(d.slice(8))}
            </span>
            <span
              aria-hidden
              className={cn('size-1.5 rounded-pill', worked ? 'bg-accent' : 'bg-transparent')}
            />
          </>
        );
        return (
          <li key={d} className="flex justify-center">
            {past ? (
              <Link
                to="/progress"
                search={{ day: d }}
                aria-label={label}
                className="flex min-w-11 flex-col items-center gap-1 rounded-lg py-1 hover:bg-surface-sunken"
              >
                {inner}
              </Link>
            ) : (
              <span
                aria-label={label}
                aria-current={isToday ? 'date' : undefined}
                className="flex min-w-11 flex-col items-center gap-1 py-1"
              >
                {inner}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
