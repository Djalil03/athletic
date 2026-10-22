import {
  cycleOutline,
  isOneRepMaxRule,
  planCycle,
  validateRule,
  type ProgressionRule,
} from '@athletic/core';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PHASE_COLOR } from '@/entities/cycle';
import { currentLocale } from '@/shared/i18n';
import { formatKg } from '@/shared/lib';
import { Badge } from '@/shared/ui';
import type { ExerciseOption } from './types';

const TEST_ONE_REP_MAX = 100;
const TEST_BODYWEIGHT = 80;

/**
 * The rule over the whole cycle for a test 1RM: block / week → sets × reps → load. Computed here
 * with core — the same functions the server plans with — so no request is needed. With the wave
 * review, a "review" row after each block but the last: the athlete picks one of the steps there.
 */
export function CyclePreview({
  rule,
  shape,
  exercise,
  reviews = null,
}: {
  rule: ProgressionRule;
  shape: { blocks: number; weeksPerBlock: number };
  exercise: ExerciseOption | undefined;
  /** The wave review's steps (kg), or null: no reviews in this cycle. */
  reviews?: readonly number[] | null;
}) {
  const { t } = useTranslation();
  const [oneRepMax, setOneRepMax] = useState(TEST_ONE_REP_MAX);
  const [bodyweight, setBodyweight] = useState(TEST_BODYWEIGHT);

  const valid =
    validateRule(rule).length === 0 &&
    shape.blocks >= 1 &&
    shape.blocks <= 12 &&
    shape.weeksPerBlock >= 1 &&
    shape.weeksPerBlock <= 12 &&
    oneRepMax > 0 &&
    (!exercise?.bodyweightLoaded || bodyweight > 0);
  const rows =
    exercise && valid && isOneRepMaxRule(rule)
      ? planCycle(rule, shape, {
          // For weighted pull-ups / dips the test 1RM is the added weight; the plan works on the total.
          oneRepMax: exercise.bodyweightLoaded ? bodyweight + oneRepMax : oneRepMax,
          exercise: {
            bodyweightLoaded: exercise.bodyweightLoaded,
            repTolerance: exercise.repTolerance,
          },
          bodyweight: exercise.bodyweightLoaded ? bodyweight : undefined,
        })
      : [];
  // Phases from core, the same as the app shows (a week per entry, like the rows).
  const outline = rows.length ? cycleOutline(rule, shape.weeksPerBlock, shape.blocks) : [];

  const input = (label: string, value: number, set: (v: number) => void) => (
    <label className="flex items-center gap-2 text-xs text-ink-muted">
      {label}
      <input
        type="number"
        inputMode="decimal"
        value={String(value)}
        onChange={(e) => set(Number(e.target.value))}
        className="font-numeral tabular-nums h-9 w-20 rounded-lg border border-line bg-surface-sunken px-2 text-center text-sm text-ink focus:border-ink focus:outline-none"
      />
    </label>
  );

  return (
    <section
      className="flex flex-col gap-3 rounded-2xl bg-surface-sunken p-4"
      aria-label={t('programForm.preview')}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h5 className="text-sm font-semibold">{t('programForm.preview')}</h5>
        <div className="flex flex-wrap gap-3">
          {input(
            exercise?.bodyweightLoaded
              ? t('programForm.previewOneRepMaxAdded')
              : t('programForm.previewOneRepMax'),
            oneRepMax,
            setOneRepMax,
          )}
          {exercise?.bodyweightLoaded &&
            input(t('programForm.previewBodyweight'), bodyweight, setBodyweight)}
        </div>
      </div>
      {!exercise ? (
        <p className="text-sm text-ink-muted">{t('programForm.previewPick')}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-ink-muted">{t('programForm.previewInvalid')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[18rem] text-sm">
            <thead className="text-left text-xs text-ink-muted">
              <tr>
                <th className="py-1.5 font-normal">{t('programForm.previewWhen')}</th>
                <th className="py-1.5 font-normal">{t('programForm.previewSets')}</th>
                <th className="py-1.5 text-right font-normal">{t('programForm.previewLoad')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const phase = outline[i]?.phase ?? 'accumulation';
                const reps =
                  r.repsMin === r.repsMax ? r.repsMin : `${String(r.repsMin)}–${String(r.repsMax)}`;
                const unweighted =
                  exercise.bodyweightLoaded &&
                  (r.load.belowBodyweight || r.load.prescribedLoad === 0);
                const load = exercise.bodyweightLoaded
                  ? `+${formatKg(r.load.prescribedLoad, currentLocale())}`
                  : formatKg(r.load.prescribedLoad, currentLocale());
                const reviewAfter =
                  reviews !== null &&
                  reviews.length > 0 &&
                  r.week === shape.weeksPerBlock - 1 &&
                  r.block < shape.blocks - 1;
                return (
                  <Fragment key={`${String(r.block)}-${String(r.week)}`}>
                    <tr className="border-t border-line">
                      <td className="py-1.5">
                        <span className="flex items-center gap-2">
                          <span
                            aria-hidden
                            className="block size-2.5 rounded-full"
                            style={{ background: PHASE_COLOR[phase] }}
                          />
                          {t('programForm.block', { n: r.block + 1 })} · {r.week + 1}
                          <span className="sr-only">{t(`phase.${phase}`)}</span>
                        </span>
                      </td>
                      <td className="font-numeral tabular-nums py-1.5">
                        {r.sets} × {reps}
                      </td>
                      <td className="font-numeral tabular-nums py-1.5 text-right">
                        {unweighted ? (
                          t('today.unweighted')
                        ) : (
                          <>
                            {load} <span className="text-xs text-ink-muted">{t('today.kg')}</span>
                          </>
                        )}
                      </td>
                    </tr>
                    {reviewAfter && (
                      <tr className="border-t border-line">
                        <td colSpan={3} className="py-2">
                          <span className="flex flex-wrap items-center gap-2">
                            <Badge tone="accent">{t('programForm.reviewMark')}</Badge>
                            <span className="text-xs text-ink-muted">
                              {t('programForm.reviewHint', {
                                list: reviews
                                  .map((kg) => `+${formatKg(kg, currentLocale())}`)
                                  .join(' / '),
                              })}
                            </span>
                          </span>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-ink-muted">{t('programForm.previewHint')}</p>
    </section>
  );
}
