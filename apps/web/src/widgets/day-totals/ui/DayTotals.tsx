import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { MACROS, NUTRIENT_COLOR, type Macro } from '@/entities/nutrition';
import type { NutrientsDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { cn, formatNumber } from '@/shared/lib';
import { Card } from '@/shared/ui';

const R = 54;
const C = 2 * Math.PI * R;

/** Eaten of the target, 0–1; over the target the ring is simply full. */
const share = (eaten: number, target: number | undefined) =>
  target && target > 0 ? Math.min(1, eaten / target) : 0;

function KcalRing({ eaten, target }: { eaten: number; target: number | null }) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const label = target
    ? t('nutrition.ringLabel', {
        eaten: formatNumber(eaten, locale),
        target: formatNumber(target, locale),
      })
    : t('nutrition.eatenOnly', { eaten: formatNumber(eaten, locale) });
  return (
    <div role="img" aria-label={label} className="relative size-28 shrink-0 min-[380px]:size-32">
      <svg viewBox="0 0 132 132" aria-hidden className="block size-full -rotate-90">
        <circle
          cx="66"
          cy="66"
          r={R}
          fill="none"
          strokeWidth={12}
          className="stroke-surface-sunken"
        />
        <circle
          cx="66"
          cy="66"
          r={R}
          fill="none"
          strokeWidth={12}
          strokeLinecap="round"
          strokeDasharray={`${String(C * share(eaten, target ?? undefined))} ${String(C)}`}
          className={NUTRIENT_COLOR.kcal.stroke}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="numeral-md tabular-nums">{formatNumber(eaten, locale)}</span>
        <span className="caption text-ink-muted">
          {target ? `/ ${formatNumber(target, locale)}` : t('nutrition.kcal')}
        </span>
      </div>
    </div>
  );
}

function MacroBar({ macro, eaten, target }: { macro: Macro; eaten: number; target?: number }) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const name = t(`nutrition.${macro}`);
  const over = target !== undefined && eaten > target ? eaten - target : 0;
  const label = target
    ? t('nutrition.barLabel', {
        name,
        eaten: formatNumber(eaten, locale),
        target: formatNumber(target, locale),
      })
    : `${name}: ${formatNumber(eaten, locale)} ${t('nutrition.grams')}`;
  return (
    <div role="img" aria-label={label} className="flex flex-col gap-1">
      <div aria-hidden className="flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="body-sm flex items-center gap-1.5">
          <span className={cn('size-2 shrink-0 rounded-full', NUTRIENT_COLOR[macro].bg)} />
          {name}
        </span>
        <span className="caption ml-auto whitespace-nowrap tabular-nums">
          {formatNumber(eaten, locale)}
          {target ? (
            <span className="text-ink-muted"> / {formatNumber(target, locale)}</span>
          ) : null}{' '}
          {t('nutrition.grams')}
        </span>
      </div>
      <div aria-hidden className="h-2 overflow-hidden rounded-full bg-surface-sunken">
        <div
          className={cn('h-full rounded-full', NUTRIENT_COLOR[macro].bg)}
          style={{ width: `${String(share(eaten, target) * 100)}%` }}
        />
      </div>
      {over > 0 ? (
        <span aria-hidden className="caption self-end font-semibold tabular-nums">
          {t('nutrition.overGrams', { n: formatNumber(over, locale) })}
        </span>
      ) : null}
    </div>
  );
}

/**
 * The day at a glance (task 043, SPEC nutrition 5): the kcal ring against the target and the
 * three macros as bars. Over the target is a number («+120 ккал») in ink — not an error.
 */
export function DayTotals({
  total,
  targets,
  against,
  note,
  header,
}: {
  total: NutrientsDto;
  targets: NutrientsDto | null;
  against: NutrientsDto | null;
  /** In place of the targets when there are none (no weight yet). */
  note?: ReactNode;
  /** Over the ring, inside the card: «Питание · Открыть ›» on Today (task 053). */
  header?: ReactNode;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const kcalDiff = against?.kcal ?? 0;
  return (
    <Card tone="raised" className="flex flex-col gap-4">
      {header}
      <div className="flex items-center gap-3 min-[380px]:gap-4">
        <div className="flex flex-col items-center gap-1">
          <KcalRing eaten={total.kcal} target={targets?.kcal ?? null} />
          {targets && (
            <span className="label tabular-nums">
              {kcalDiff > 0
                ? t('nutrition.over', { n: formatNumber(kcalDiff, locale) })
                : t('nutrition.left', { n: formatNumber(-kcalDiff, locale) })}
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {MACROS.map((m) => (
            <MacroBar key={m} macro={m} eaten={total[m]} target={targets?.[m]} />
          ))}
        </div>
      </div>
      {note}
    </Card>
  );
}
