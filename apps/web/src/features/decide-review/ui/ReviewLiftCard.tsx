import { useTranslation } from 'react-i18next';
import type { CycleReviewExerciseDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { cn, formatKg } from '@/shared/lib';
import { Badge, Card, SegmentedControl } from '@/shared/ui';
import { displayOrder, optionLabel } from '../lib/options';

const DOTS = [
  ['green', 'bg-ready-good'],
  ['orange', 'bg-ready-mid'],
  ['red', 'bg-ready-low'],
] as const;

/** How the block went, in words and numbers: sets to plan, misses, tired days, lowerings. */
export function ReviewFacts({ lift }: { lift: CycleReviewExerciseDto }) {
  const { t } = useTranslation();
  const f = lift.facts;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge>{t('review.setsDone', { done: f.setsDone, planned: f.setsPlanned })}</Badge>
      {f.maxMissedReps > 0 && <Badge>{t('review.missed', { n: f.maxMissedReps })}</Badge>}
      {f.readiness.orange > 0 && (
        <Badge>{t('review.orangeDays', { count: f.readiness.orange })}</Badge>
      )}
      {f.readiness.red > 0 && <Badge>{t('review.redDays', { count: f.readiness.red })}</Badge>}
      {f.loweredSessions > 0 && <Badge>{t('review.lowered', { count: f.loweredSessions })}</Badge>}
      <span className="flex items-center gap-2 px-1">
        {DOTS.map(([key, color]) => (
          <span key={key} className="caption flex items-center gap-1 text-ink-muted" aria-hidden>
            <span className={`size-2.5 rounded-pill ${color}`} />
            {f.readiness[key]}
          </span>
        ))}
        <span className="sr-only">
          {t('review.readinessDots', {
            green: f.readiness.green,
            orange: f.readiness.orange,
            red: f.readiness.red,
          })}
        </span>
      </span>
    </div>
  );
}

/** "Совет: +5 кг" and the reason in one line. */
export function ReviewAdvice({ lift }: { lift: CycleReviewExerciseDto }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-1">
      <Badge tone="accent">
        {lift.recommended > 0
          ? t('review.advice', { kg: formatKg(lift.recommended, currentLocale()) })
          : t('review.adviceKeep')}
      </Badge>
      <span className="body-sm text-ink-muted">{t(`review.reason.${lift.reason}`)}</span>
    </div>
  );
}

/**
 * A wave lift (pull-ups, dips) of the review: its facts, the advice, the choice (the advice by
 * default) and what the choice does to the heaviest week of the next block.
 */
export function ReviewLiftCard({
  lift,
  value,
  onChange,
}: {
  lift: CycleReviewExerciseDto;
  value: number;
  onChange: (increment: number) => void;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const preview = lift.previews.find((p) => p.increment === value);
  const week = preview?.week;
  const from = preview?.topWeekLoadBefore;
  const to = preview?.topWeekLoadAfter;
  const hasPreview = typeof week === 'number' && typeof from === 'number' && typeof to === 'number';
  const kg = (v: number) => `${lift.bodyweightLoaded ? '+' : ''}${formatKg(v, locale)}`;
  return (
    <Card tone="raised" className="flex flex-col gap-5">
      <h2 className="heading m-0">{lift.name}</h2>
      <ReviewFacts lift={lift} />
      <ReviewAdvice lift={lift} />
      <SegmentedControl
        label={`${t('review.choice')}: ${lift.name}`}
        value={String(value)}
        onChange={(v) => onChange(Number(v))}
        options={displayOrder(lift.options).map((o) => ({
          value: String(o),
          label: optionLabel(o, t, locale),
        }))}
      />
      {hasPreview && (
        <p className="m-0" aria-live="polite">
          {/* The full sentence for screen readers; the row below is the same, styled. */}
          <span className="sr-only">
            {from === to
              ? t('review.previewSame', { w: week + 1, kg: kg(to) })
              : t('review.preview', { w: week + 1, from: kg(from), to: kg(to) })}
          </span>
          <span className="flex flex-wrap items-baseline gap-x-2" aria-hidden>
            <span className="body-sm text-ink-muted">{t('review.weekLabel', { w: week + 1 })}</span>
            {/* The weight stays: one number, no arrow. */}
            {from !== to && (
              <>
                <span className="numeral-md tabular-nums">{kg(from)}</span>
                <span className="body-sm text-ink-muted">→</span>
              </>
            )}
            <span className={cn('numeral-md tabular-nums', from !== to && 'text-accent-ink')}>
              {kg(to)}
            </span>
            <span className="body-sm text-ink-muted">{t('today.kg')}</span>
          </span>
        </p>
      )}
    </Card>
  );
}
