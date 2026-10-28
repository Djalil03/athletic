import { glassesShown } from '@athletic/core';
import { GlassWater } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { currentLocale } from '@/shared/i18n';
import { cn } from '@/shared/lib';
import { Card, Spinner } from '@/shared/ui';
import { useWater } from '../model/water';

const litres = (ml: number, locale: string) =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(ml / 1000);

/**
 * Water by glasses (task 052, SPEC app-v2 H4): «0,75 из 2,75 л» and the glasses, six a row — 12,
 * or as many as a goal over 3 l takes. A tap on glass N makes it N; on the last full one, one
 * less. On «Сегодня» and in «Питание», the same value for the day.
 */
export function WaterCard({ date }: { date: string }) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const { water, set } = useWater(date, t('water.failed'));
  const data = water.data;

  return (
    <Card tone="flat" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="heading m-0">{t('water.title')}</h2>
        {data && (
          <span className="body-sm text-ink-muted tabular-nums">
            {t('water.amount', {
              v: litres(data.glasses * data.glassMl, locale),
              goal: litres(data.goalMl, locale),
            })}
          </span>
        )}
      </div>
      {!data ? (
        <Spinner />
      ) : (
        <ol className="m-0 grid list-none grid-cols-6 gap-2 p-0" aria-label={t('water.title')}>
          {Array.from({ length: glassesShown(data.goalMl) }, (_, i) => {
            const n = i + 1;
            const full = n <= data.glasses;
            return (
              <li key={n}>
                <button
                  type="button"
                  aria-pressed={full}
                  aria-label={t('water.glass', { n })}
                  onClick={() => set(n === data.glasses ? n - 1 : n)}
                  className={cn(
                    'grid h-12 w-full cursor-pointer place-items-center rounded-lg transition-colors duration-(--duration-fast)',
                    full ? 'bg-accent-soft text-accent-ink' : 'bg-surface-sunken text-ink-muted',
                  )}
                >
                  <GlassWater
                    size={22}
                    strokeWidth={2.2}
                    aria-hidden
                    className={cn(full ? 'opacity-100' : 'opacity-60')}
                  />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
