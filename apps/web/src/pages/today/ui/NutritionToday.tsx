import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useGetNutritionDay, useGetNutritionProfile } from '@/shared/api';
import { localIsoDate } from '@/shared/lib';
import { Button, Card, Skeleton } from '@/shared/ui';
import { DayTotals } from '@/widgets/day-totals';

/**
 * The day's food on Today (task 053, SPEC app-v2 H3): the ring and the bars of «Питание», the
 * same numbers, «Открыть ›». Without the questionnaire — «Настроить питание».
 */
export function NutritionToday() {
  const { t } = useTranslation();
  const date = localIsoDate();
  const profile = useGetNutritionProfile();
  const day = useGetNutritionDay(date, { query: { enabled: Boolean(profile.data) } });

  if (profile.isPending || (profile.data && day.isPending))
    return <Skeleton className="h-44" label={t('today.loadingNutrition')} />;
  if (!profile.data)
    return (
      <Card tone="flat" className="flex flex-col items-start gap-3">
        <h2 className="heading m-0">{t('nutrition.title')}</h2>
        <p className="body-sm m-0 text-ink-muted">{t('today.nutritionEmpty')}</p>
        <Button asChild variant="secondary">
          <Link to="/nutrition">{t('today.nutritionSetup')}</Link>
        </Button>
      </Card>
    );
  if (!day.data) return null;
  return (
    <DayTotals
      total={day.data.total}
      targets={day.data.targets}
      against={day.data.against}
      header={
        <div className="flex items-center justify-between gap-2">
          <h2 className="heading m-0">{t('nutrition.title')}</h2>
          <Link
            to="/nutrition"
            className="label inline-flex min-h-10 items-center gap-0.5 rounded-md text-ink"
          >
            {t('today.open')}
            <ChevronRight size={16} strokeWidth={2.4} aria-hidden />
          </Link>
        </div>
      }
    />
  );
}
