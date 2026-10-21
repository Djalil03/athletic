import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OneRepMaxGauge } from '@/entities/one-rep-max';
import {
  ApiError,
  getGetCycleReviewQueryKey,
  getGetOneRepMaxHistoryQueryKey,
  getGetTodayQueryKey,
  getListOneRepMaxesQueryKey,
  getListProgressExercisesQueryKey,
  useDecideCycleReview,
  type CycleReviewDto,
  type CycleReviewResultDto,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, formatKg } from '@/shared/lib';
import { Button, ErrorNote } from '@/shared/ui';
import { useReviewChoices } from '../model/useReviewChoices';
import { ReviewLiftCard } from './ReviewLiftCard';
import { ReviewOthers } from './ReviewOthers';

/** How long the new 1RM stays on screen before Today (when motion is allowed). */
const SHOW_MS = 2600;

/**
 * The athlete's decision on the wave review: a card per wave lift, the other main lifts in a
 * list, one button for the next block. After it the gauge shows the new 1RM, then Today.
 */
export function DecideReview({ review }: { review: CycleReviewDto }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const decide = useDecideCycleReview();
  const { choices, choose, asAdvised } = useReviewChoices(review);
  const [result, setResult] = useState<CycleReviewResultDto | null>(null);

  const wave = review.exercises.filter((e) => e.wave);
  const others = review.exercises.filter((e) => !e.wave);
  const nextBlock = review.block + 2;

  const toToday = async () => {
    await Promise.all(
      [
        getGetTodayQueryKey(),
        getGetCycleReviewQueryKey(),
        getListOneRepMaxesQueryKey(),
        getListProgressExercisesQueryKey(),
        getGetOneRepMaxHistoryQueryKey(),
      ].map((queryKey) => qc.invalidateQueries({ queryKey })),
    );
    await navigate({ to: '/' });
  };

  const submit = async () => {
    const res = await decide
      .mutateAsync({
        data: {
          decisions: review.exercises.map((e) => ({
            exerciseId: e.exerciseId,
            increment: choices[e.exerciseId] ?? e.recommended,
          })),
        },
      })
      .catch((e: unknown) => {
        // Already decided (another tab, a repeat): nothing to do here any more.
        if (e instanceof ApiError && e.status === 409) void toToday();
        return null;
      });
    if (res) setResult(res);
  };

  return (
    <>
      <div className="flex flex-col gap-4">
        {wave.map((lift) => (
          <ReviewLiftCard
            key={lift.exerciseId}
            lift={lift}
            value={choices[lift.exerciseId] ?? lift.recommended}
            onChange={(v) => choose(lift.exerciseId, v)}
          />
        ))}
        {others.length > 0 && (
          <>
            {/* Above the list: sets every choice, the wave lifts too, back to the advice. */}
            <div className="-mb-2 flex justify-end">
              <Button variant="ghost" onClick={asAdvised}>
                {t('review.asAdvised')}
              </Button>
            </div>
            <ReviewOthers lifts={others} choices={choices} onChange={choose} />
          </>
        )}
      </div>

      <div className="sticky bottom-[calc(var(--nav-h)+var(--space-3))] z-20 -mx-2 mt-6 flex flex-col gap-3 rounded-xl bg-glass p-2 shadow-lg [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)] md:bottom-4">
        {decide.error && !(decide.error instanceof ApiError && decide.error.status === 409) ? (
          <ErrorNote>{errorText(t, decide.error)}</ErrorNote>
        ) : null}
        <Button
          variant="primary"
          size="lg"
          block
          onClick={submit}
          loading={decide.isPending}
          loadingText={t('today.saving')}
        >
          {t('review.start', { n: nextBlock })}
        </Button>
      </div>

      {result && <NewWeights result={result} review={review} onDone={toToday} />}
    </>
  );
}

/**
 * After the decision: the gauge sweeps the lead lift's 1RM from the old value to the new one,
 * the increment in accent, then Today. With reduced motion: the end state and a button.
 */
function NewWeights({
  result,
  review,
  onDone,
}: {
  result: CycleReviewResultDto;
  review: CycleReviewDto;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const waveIds = new Set(review.exercises.filter((e) => e.wave).map((e) => e.exerciseId));
  const shown =
    result.exercises.find((e) => waveIds.has(e.exerciseId) && e.chosen > 0) ??
    result.exercises.find((e) => waveIds.has(e.exerciseId)) ??
    result.exercises[0];

  useEffect(() => {
    if (reduced) return;
    const id = window.setTimeout(onDone, SHOW_MS);
    return () => window.clearTimeout(id);
  }, [reduced, onDone]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-weights-title"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-bg px-4 motion-safe:animate-[fade-in_var(--duration-base)_ease-out]"
    >
      <h2 id="new-weights-title" className="title m-0 text-center">
        {t('review.done', { n: review.block + 2 })}
      </h2>
      {shown && typeof shown.oneRepMaxAfter === 'number' && (
        <OneRepMaxGauge
          value={shown.oneRepMaxAfter}
          previous={shown.oneRepMaxBefore ?? undefined}
          unit={t('today.kg')}
          label={t('result.oneRepMaxOf', { name: shown.name })}
        />
      )}
      {/* The gauge moves the 1RM; this is the step of the working weight, so it is named. */}
      {shown && shown.chosen > 0 && (
        <p className="m-0 flex flex-col items-center gap-1">
          <span className="numeral-lg text-accent-ink">
            {t('review.gain', { kg: formatKg(shown.chosen, currentLocale()) })}
          </span>
          <span className="body-sm text-ink-muted">{t('review.gainHint')}</span>
        </p>
      )}
      {/* The dialog opens with the way out focused. */}
      <Button autoFocus variant="accent" size="lg" onClick={onDone}>
        {t('review.toToday')}
      </Button>
    </div>
  );
}
