import { changeOver } from '@athletic/core';
import { ParentSize } from '@visx/responsive';
import { scaleLinear } from '@visx/scale';
import { LinePath } from '@visx/shape';
import { useTranslation } from 'react-i18next';
import { useListBodyMetrics, type BodyMetricDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { formatKg, formatSignedKg } from '@/shared/lib';
import { Card, StatNumber } from '@/shared/ui';
import { LogBodyWeight } from './LogBodyWeight';

/** Body weight: the latest value, the change over a month, a sparkline, today's entry. */
export function BodyWeightCard() {
  const { t } = useTranslation();
  const locale = currentLocale();
  const metrics = useListBodyMetrics();
  const points = metrics.data ?? [];
  const latest = points.at(-1)?.weightKg ?? null;
  const change =
    latest === null
      ? null
      : changeOver(
          points.map((p) => ({ date: p.measuredOn, value: p.weightKg })),
          latest,
          new Date().toISOString().slice(0, 10),
        );

  return (
    <Card tone="flat" className="flex flex-col gap-5">
      {latest === null ? (
        <div className="flex flex-col gap-1">
          <h2 className="heading m-0">{t('progress.bodyweight')}</h2>
          <p className="body-sm m-0 text-ink-muted">{t('progress.bodyweightEmpty')}</p>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-4">
          <StatNumber
            size="xl"
            label={t('progress.bodyweight')}
            value={formatKg(latest, locale)}
            unit={t('today.kg')}
            delta={
              change
                ? {
                    value: `${formatSignedKg(change.kg, locale)} ${t('today.kg')}`,
                    direction: change.kg > 0 ? 'up' : change.kg < 0 ? 'down' : 'flat',
                    label: t('progress.perMonth'),
                  }
                : undefined
            }
          />
          {points.length > 1 && (
            <div className="h-12 w-28 shrink-0 sm:w-40" aria-hidden>
              <ParentSize>
                {({ width, height }) =>
                  width > 0 && <Sparkline points={points} width={width} height={height} />
                }
              </ParentSize>
            </div>
          )}
        </div>
      )}
      {/* Keyed by the latest value so the field shows it again after a save elsewhere. */}
      {!metrics.isPending && <LogBodyWeight key={latest ?? 'none'} latest={latest} />}
    </Card>
  );
}

function Sparkline({
  points,
  width,
  height,
}: {
  points: BodyMetricDto[];
  width: number;
  height: number;
}) {
  const recent = points.slice(-30);
  const values = recent.map((p) => p.weightKg);
  const x = scaleLinear({ domain: [0, Math.max(1, recent.length - 1)], range: [4, width - 6] });
  const y = scaleLinear({
    domain: [Math.min(...values) - 0.3, Math.max(...values) + 0.3],
    range: [height - 6, 6],
  });
  const last = recent.length - 1;
  return (
    <svg width={width} height={height} className="block overflow-visible">
      <LinePath
        data={recent}
        x={(_, i) => x(i)}
        y={(p) => y(p.weightKg)}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="fill-none stroke-ink-muted"
      />
      <circle cx={x(last)} cy={y(values[last])} r={4} className="fill-ink" />
    </svg>
  );
}
