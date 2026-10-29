import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GetSummaryPeriod, useGetSummary } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { formatKg, localIsoDate } from '@/shared/lib';
import { Card, SegmentedControl, Skeleton, StatNumber } from '@/shared/ui';

/**
 * «За месяц» (task 053, SPEC app-v2 H5): workouts, tonnes lifted (working sets), body weight and
 * its change — over a month, three months or a year, as `/me/summary` counts them.
 */
export function MonthSummary() {
  const { t } = useTranslation();
  const locale = currentLocale();
  const [period, setPeriod] = useState<GetSummaryPeriod>(GetSummaryPeriod.month);
  // Ending on the local today (task 058), not the server's.
  const summary = useGetSummary({ period, date: localIsoDate() });
  const data = summary.data;
  const kg = t('today.kg');
  const change = data?.bodyweight.change;
  const weight = data?.bodyweight.value ?? null;

  return (
    <Card tone="flat" className="flex flex-col gap-4">
      <h2 className="heading m-0">{t('today.month')}</h2>
      <SegmentedControl
        label={t('today.period')}
        value={period}
        onChange={setPeriod}
        options={[
          { value: GetSummaryPeriod.month, label: t('today.periodMonth') },
          { value: GetSummaryPeriod.quarter, label: t('today.periodQuarter') },
          { value: GetSummaryPeriod.year, label: t('today.periodYear') },
        ]}
      />
      {!data ? (
        <Skeleton className="h-20" label={t('today.loadingSummary')} />
      ) : (
        <div className="grid grid-cols-3 gap-3">
          <StatNumber value={String(data.workouts)} label={t('today.workouts')} />
          <StatNumber
            value={formatKg(Math.round(data.tonnage / 100) / 10, locale)}
            label={t('today.tonnes')}
          />
          <StatNumber
            value={weight === null ? '—' : formatKg(weight, locale)}
            unit={weight === null ? undefined : kg}
            label={t('today.bodyweight')}
            delta={
              change
                ? {
                    value: `${change.kg > 0 ? '+' : change.kg < 0 ? '−' : ''}${formatKg(Math.abs(change.kg), locale)} ${kg}`,
                    direction: change.kg > 0 ? 'up' : change.kg < 0 ? 'down' : 'flat',
                  }
                : undefined
            }
          />
        </div>
      )}
    </Card>
  );
}
