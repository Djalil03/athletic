import { useTranslation } from 'react-i18next';
import type { TodayDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { formatKg } from '@/shared/lib';
import { Card } from '@/shared/ui';

/** What the picked session holds before it starts: each exercise, sets × reps and the weight. */
export function SessionPreview({ plan }: { plan: TodayDto }) {
  const { t } = useTranslation();
  const locale = currentLocale();
  return (
    <Card tone="flat" className="flex flex-col gap-3">
      <h2 className="title m-0">{plan.sessionName}</h2>
      <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('week.plan')}>
        {plan.exercises.map((e) => {
          const reps =
            e.repsMin === null || e.repsMin === undefined
              ? null
              : e.repsMin === e.repsMax
                ? String(e.repsMin)
                : `${String(e.repsMin)}–${String(e.repsMax)}`;
          // Pull-ups / dips at or below body weight: no added weight, as the exercise card says.
          const unweighted =
            e.exercise.bodyweightLoaded && (e.belowBodyweight || e.prescribedLoad === 0);
          const load =
            e.prescribedLoad === null || e.prescribedLoad === undefined
              ? null
              : unweighted
                ? t('today.unweighted')
                : `${e.exercise.bodyweightLoaded ? '+' : ''}${formatKg(e.prescribedLoad, locale)} ${t('today.kg')}`;
          return (
            <li
              key={e.sessionExerciseId}
              className="flex items-baseline justify-between gap-3 border-t border-line pt-2 first:border-t-0 first:pt-0"
            >
              <span className="body min-w-0">{e.exercise.name}</span>
              <span className="body-sm shrink-0 tabular-nums text-ink-muted">
                {[reps ? t('week.sets', { sets: e.sets, reps }) : `${String(e.sets)} ×`, load]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
