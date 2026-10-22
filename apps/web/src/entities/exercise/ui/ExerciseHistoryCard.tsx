import { scaleLinear } from '@visx/scale';
import { LinePath } from '@visx/shape';
import { useTranslation } from 'react-i18next';
import type { ExerciseHistoryDto, ExerciseHistorySetDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { formatDay, formatKg } from '@/shared/lib';
import { Card } from '@/shared/ui';

/** "3 × 22,5 × 7" when every set is the same, else "22,5 × 7, 22,5 × 6"; "+" for the belt. */
export function setsLine(sets: readonly ExerciseHistorySetDto[], added: boolean, locale: string) {
  const one = (s: ExerciseHistorySetDto) =>
    `${added && s.load > 0 ? '+' : ''}${formatKg(s.load, locale)} × ${String(s.reps)}`;
  const same = sets.every((s) => s.load === sets[0].load && s.reps === sets[0].reps);
  return same && sets.length > 1
    ? `${String(sets.length)} × ${one(sets[0])}`
    : sets.map(one).join(', ');
}

/** «Моя история» on the exercise card (task 027): last time, best 1RM, a small chart. */
export function ExerciseHistoryCard({
  history,
  bodyweightLoaded,
}: {
  history: ExerciseHistoryDto;
  bodyweightLoaded: boolean;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const last = history.last;

  return (
    <Card tone="flat" className="flex flex-col gap-3">
      <h3 className="heading m-0">{t('card.history')}</h3>
      {!last ? (
        <p className="body m-0 text-ink-muted">{t('card.never')}</p>
      ) : (
        <div className="flex items-end justify-between gap-4">
          <dl className="m-0 flex min-w-0 flex-col gap-2">
            <div className="flex flex-col">
              <dt className="caption text-ink-muted">{t('card.lastTime')}</dt>
              <dd className="body m-0 tabular-nums">
                {formatDay(last.performedOn, locale)} ·{' '}
                {setsLine(last.sets, bodyweightLoaded, locale)}
              </dd>
            </div>
            {typeof history.bestOneRepMax === 'number' && (
              <div className="flex flex-col">
                <dt className="caption text-ink-muted">
                  {bodyweightLoaded ? t('card.bestTotal') : t('card.best')}
                </dt>
                <dd className="body m-0 tabular-nums">
                  {formatKg(history.bestOneRepMax, locale)} {t('today.kg')}
                </dd>
              </div>
            )}
          </dl>
          {history.points.length > 1 && (
            <Sparkline values={history.points.map((p) => p.oneRepMax)} />
          )}
        </div>
      )}
    </Card>
  );
}

/** The e1RM of each workout, oldest first; the last one marked. Decorative: the numbers are above. */
function Sparkline({ values }: { values: number[] }) {
  const width = 112;
  const height = 44;
  const x = scaleLinear({ domain: [0, Math.max(1, values.length - 1)], range: [4, width - 6] });
  const y = scaleLinear({
    domain: [Math.min(...values) - 1, Math.max(...values) + 1],
    range: [height - 6, 6],
  });
  const last = values.length - 1;
  return (
    <svg width={width} height={height} aria-hidden className="block shrink-0 overflow-visible">
      <LinePath
        data={values}
        x={(_, i) => x(i)}
        y={(v) => y(v)}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="fill-none stroke-ink-muted"
      />
      <circle cx={x(last)} cy={y(values[last])} r={4} className="fill-ink" />
    </svg>
  );
}
