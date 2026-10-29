import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ArrowUp, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { OneRepMaxGauge } from '@/entities/one-rep-max';
import type { LoggedExercises } from '@/features/log-workout';
import {
  getGetTodayQueryKey,
  useGetToday,
  type ExerciseResultDto,
  type WorkoutResultDto,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { formatKg } from '@/shared/lib';
import { Badge, Button, Card, IconButton, StatNumber } from '@/shared/ui';

interface Props {
  result: WorkoutResultDto;
  exercises: LoggedExercises;
  /** The session's name: «Турник · 52 мин». */
  sessionName?: string | null;
  /** Where the logged session was in the cycle (the programme has moved on since); none for a free one. */
  position?: { block: number; week: number } | null;
  loggedSessionId: string;
  onDone: () => void;
}

const has = (v: number | null | undefined): v is number => v !== null && v !== undefined;

/**
 * The outcome as it is told: a first session that did not set the 1RM (an accessory, a paused
 * slot, a swapped lift that showed less) is «Первый раз — записано», not «посчитан 1ПМ» (046).
 */
export const outcomeKey = (r: ExerciseResultDto): string =>
  r.outcome === 'firstSession' && !(has(r.oneRepMaxAfter) && r.oneRepMaxAfter !== r.oneRepMaxBefore)
    ? 'firstSessionKept'
    : r.outcome;

/**
 * A double / linear slot (task 036): what the next session takes — up a step («В следующий раз:
 * 42,5 кг», the accent), the same («Держим 40 кг — добери повторения»), the weight just picked
 * («Стартовый вес»), or the same with a rollback to come.
 */
export function NextLoadLine({
  result: r,
  bodyweightLoaded,
}: {
  result: ExerciseResultDto;
  bodyweightLoaded: boolean;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  if (!r.suggestion || !has(r.nextLoad)) return null;
  const kg = `${bodyweightLoaded ? '+' : ''}${formatKg(r.nextLoad, locale)}`;
  if (r.suggestion === 'increase')
    return (
      <span className="body-sm inline-flex items-center gap-1.5 font-semibold text-accent-ink">
        <ArrowUp size={16} strokeWidth={2.4} aria-hidden />
        {t('result.nextLoad', { kg })}
      </span>
    );
  return <span className="body-sm text-ink-muted">{t(`result.load.${r.suggestion}`, { kg })}</span>;
}

/**
 * A weight up next time: what the workout gave (W9) — the next load up, a 1RM grown, or every set
 * done in a wave, the one told «на следующей неделе вес подрастёт» (task 058).
 */
const isGain = (r: ExerciseResultDto) =>
  r.suggestion === 'increase' ||
  (has(r.oneRepMaxBefore) && has(r.oneRepMaxAfter) && r.oneRepMaxAfter > r.oneRepMaxBefore) ||
  (!r.suggestion && r.outcome === 'complete');

/**
 * After logging (task 051, SPEC app-v2 W9): «Записано», the session and how long it took; tonnes
 * lifted, records and gains; the main lift's 1RM on the gauge (the one orchestrated motion moment
 * of the app); every exercise with its sets, «Рекорд» and what comes next; then «Готово».
 */
export function WorkoutResult({
  result,
  exercises,
  sessionName = null,
  position,
  loggedSessionId,
  onDone,
}: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const reduced = useReducedMotion();
  const qc = useQueryClient();
  // The programme has advanced: fetch the next session for the "Next" card (and for Today).
  useEffect(() => {
    void qc.invalidateQueries({ queryKey: getGetTodayQueryKey() });
  }, [qc]);
  const today = useGetToday();
  const next = today.data && today.data.sessionId !== loggedSessionId ? today.data : null;
  const nextFirst = next?.exercises[0];
  const [lead] = result.results;
  const info = (r: ExerciseResultDto) => exercises[r.exerciseId];
  const record =
    lead && has(lead.oneRepMaxBefore) && has(lead.oneRepMaxAfter)
      ? lead.oneRepMaxAfter > lead.oneRepMaxBefore
      : false;
  const kg = t('today.kg');
  const records = result.records.length;
  const gains = result.results.filter(isGain).length;

  const appear = (i: number) =>
    reduced
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { delay: 0.08 * i, duration: 0.28 },
        };

  return (
    <section className="flex flex-col gap-6 pb-4">
      <div className="flex items-center justify-between">
        <IconButton variant="secondary" aria-label={t('result.close')} onClick={onDone}>
          <X size={22} strokeWidth={2.4} aria-hidden />
        </IconButton>
        {position && (
          <span className="body-sm text-ink-muted">
            {t('result.position', { block: position.block + 1, week: position.week + 1 })}
          </span>
        )}
      </div>

      <header className="flex flex-col gap-1">
        <h1 className="display m-0">{t('result.title')}</h1>
        {(sessionName || has(result.durationMinutes)) && (
          <p className="body m-0 text-ink-muted">
            {[
              sessionName,
              has(result.durationMinutes) && t('result.minutes', { n: result.durationMinutes }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
      </header>

      <Card tone="flat" className="grid grid-cols-3 gap-3">
        <StatNumber
          value={formatKg(Math.round(result.tonnage / 100) / 10, locale)}
          label={t('result.tonnes')}
        />
        <StatNumber
          value={String(records)}
          label={t('result.recordsWord', { count: records })}
          tone={records > 0 ? 'accent' : undefined}
        />
        <StatNumber value={String(gains)} label={t('result.gainsWord', { count: gains })} />
      </Card>

      {lead && has(lead.oneRepMaxAfter) && (
        <motion.div {...appear(0)}>
          <Card tone="raised" className="flex flex-col items-center gap-4 py-8 text-center">
            {record && <Badge tone="accent">{t('result.record')}</Badge>}
            <OneRepMaxGauge
              value={lead.oneRepMaxAfter}
              previous={has(lead.oneRepMaxBefore) ? lead.oneRepMaxBefore : undefined}
              unit={kg}
              label={t('result.oneRepMaxOf', { name: info(lead)?.name ?? '' })}
            />
            <p className="body-sm m-0 max-w-xs text-ink-muted">
              {info(lead)?.bodyweightLoaded && `${t('result.bodyweightNote')} `}
              {/* A double / linear slot: its weight grows by its sets, the 1RM is only an estimate. */}
              {lead.suggestion
                ? t('result.explainWeight')
                : t(`result.explain.${outcomeKey(lead)}`)}
            </p>
          </Card>
        </motion.div>
      )}

      {result.results.length > 0 && (
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {result.results.map((r, i) => {
            const diff =
              has(r.oneRepMaxBefore) && has(r.oneRepMaxAfter)
                ? Math.round((r.oneRepMaxAfter - r.oneRepMaxBefore) * 10) / 10
                : null;
            return (
              <motion.li key={`${r.exerciseId}-${String(r.position)}`} {...appear(i + 1)}>
                <Card tone="flat" className="flex items-center justify-between gap-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="heading">{info(r)?.name}</span>
                      {r.isPr && <Badge tone="accent">{t('notebook.record')}</Badge>}
                    </span>
                    {info(r)?.line && <span className="body-sm text-ink">{info(r)?.line}</span>}
                    <span className="body-sm text-ink-muted">{t(`result.${outcomeKey(r)}`)}</span>
                    <NextLoadLine
                      result={r}
                      bodyweightLoaded={info(r)?.bodyweightLoaded ?? false}
                    />
                  </div>
                  {has(r.oneRepMaxAfter) && i > 0 && (
                    <StatNumber
                      className="shrink-0"
                      label={t('result.oneRepMax')}
                      value={formatKg(Math.round(r.oneRepMaxAfter * 10) / 10, locale)}
                      unit={kg}
                      delta={
                        diff === null
                          ? undefined
                          : diff === 0
                            ? { value: t('result.unchanged'), direction: 'flat' }
                            : {
                                value: `${diff > 0 ? '+' : '−'}${formatKg(Math.abs(diff), locale)} ${kg}`,
                                direction: diff > 0 ? 'up' : 'down',
                              }
                      }
                    />
                  )}
                </Card>
              </motion.li>
            );
          })}
        </ol>
      )}

      {next && nextFirst && (
        <Card tone="flat" className="flex items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-pill bg-surface-sunken text-accent-ink">
            <ArrowRight size={22} strokeWidth={2.4} aria-hidden />
          </span>
          <span className="flex flex-col">
            <span className="caption text-ink-muted">{t('result.nextLabel')}</span>
            <span className="heading">
              {next.sessionName}, {nextFirst.sets} ×{' '}
              {nextFirst.repsMin === nextFirst.repsMax
                ? nextFirst.repsMin
                : `${nextFirst.repsMin}–${nextFirst.repsMax}`}
            </span>
          </span>
        </Card>
      )}

      <Button variant="accent" size="lg" block onClick={onDone}>
        {t('result.done')}
      </Button>
    </section>
  );
}
