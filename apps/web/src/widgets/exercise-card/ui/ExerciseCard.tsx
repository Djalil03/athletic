import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Phase } from '@/entities/cycle';
import { initialEntry, type ExerciseEntry, type SetEntry } from '@/entities/workout';
import { SetRow } from '@/features/log-set';
import { SwapExercise } from '@/features/swap-exercise';
import type { PlannedExerciseDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { formatKg } from '@/shared/lib';
import { Badge, Card, StatNumber } from '@/shared/ui';

interface Props {
  planned: PlannedExerciseDto;
  entry: ExerciseEntry;
  /** The current week's phase: the colour of the weight and of the done discs. */
  phase: Phase;
  /** The exercise being done: raised, with its sets. The others are flat and folded. */
  expanded: boolean;
  onExpand: () => void;
  /** An updater, applied by the owner with a functional setState (quick taps are not lost). */
  onChange: (update: (entry: ExerciseEntry) => ExerciseEntry) => void;
}

/** One exercise of today's session: the prescribed weight, sets × reps and the set rows. */
export function ExerciseCard({ planned, entry, phase, expanded, onExpand, onChange }: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const swapped = entry.exerciseId !== planned.exercise.id;
  const current = swapped
    ? (planned.alternatives.find((a) => a.id === entry.exerciseId) ?? planned.exercise)
    : planned.exercise;
  const reps =
    planned.repsMin === planned.repsMax
      ? `${planned.repsMin}`
      : `${planned.repsMin}–${planned.repsMax}`;
  const scheme = `${planned.sets} × ${reps}`;
  const showPlan =
    !swapped &&
    !planned.needsOneRepMax &&
    planned.prescribedLoad !== null &&
    planned.prescribedLoad !== undefined;
  const unweighted = planned.belowBodyweight || planned.prescribedLoad === 0;
  const load = showPlan
    ? `${current.bodyweightLoaded ? '+' : ''}${formatKg(planned.prescribedLoad!, locale)}`
    : null;
  const done = entry.sets.filter((s) => s.done).length;

  const updateSet = (i: number) => (update: (s: SetEntry) => SetEntry) =>
    onChange((e) => ({ ...e, sets: e.sets.map((s, j) => (j === i ? update(s) : s)) }));

  const badges = planned.modifiers?.pause ? (
    <Badge className="shrink-0">{t('today.pause', { s: planned.modifiers.pause.seconds })}</Badge>
  ) : null;
  const swap = planned.alternatives.length > 0 && (
    <SwapExercise
      planned={planned}
      value={entry.exerciseId}
      onSwap={(exerciseId) => onChange(() => initialEntry(planned, exerciseId))}
    />
  );

  if (!expanded) {
    return (
      <Card tone="flat" className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onExpand}
          aria-expanded={false}
          className="-m-2 flex cursor-pointer flex-col gap-2 rounded-lg p-2 text-left"
        >
          <span className="flex w-full items-start justify-between gap-3">
            <span className="heading">{current.name}</span>
            <span className="flex shrink-0 items-center gap-2">
              {badges}
              {done > 0 && (
                <span className="caption text-ink-muted">
                  {t('today.setsDone', { done, total: entry.sets.length })}
                </span>
              )}
              <ChevronDown size={20} strokeWidth={2.2} className="text-ink-muted" aria-hidden />
            </span>
          </span>
          <span className="flex flex-wrap items-baseline gap-x-3">
            {load &&
              (unweighted ? (
                <span className="body text-ink-muted">{t('today.unweighted')}</span>
              ) : (
                <span className="flex items-baseline gap-1">
                  <span className="numeral-md">{load}</span>
                  <span className="caption text-ink-muted">{t('today.kg')}</span>
                </span>
              ))}
            <span className="numeral-md text-ink-muted">{scheme}</span>
          </span>
        </button>
        {swap}
      </Card>
    );
  }

  return (
    <Card tone="raised" className="flex flex-col gap-5">
      <header className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="heading m-0">{current.name}</h3>
          <span className="flex shrink-0 items-center gap-2">
            {badges}
            <span className="caption text-ink-muted">
              {t('today.setsDone', { done, total: entry.sets.length })}
            </span>
          </span>
        </div>

        {showPlan &&
          (unweighted ? (
            <p className="title m-0 text-ink">{t('today.unweighted')}</p>
          ) : (
            <StatNumber
              size="xl"
              tone={phase}
              value={load!}
              unit={t('today.kg')}
              label={current.bodyweightLoaded ? t('today.addedLoad') : t('today.workingLoad')}
            />
          ))}
        <div className="flex flex-col gap-1">
          <span className="numeral-md">{scheme}</span>
          {showPlan && planned.percent !== null && planned.percent !== undefined && (
            <span className="body-sm text-ink-muted">
              {t('today.percentOf1rm', { p: Math.round(planned.percent * 100) })}
            </span>
          )}
        </div>
        {!showPlan && <p className="body-sm m-0 text-ink-muted">{t('today.chooseWeight')}</p>}
        {swap}
      </header>

      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {entry.sets.map((s, i) => (
          <SetRow key={i} index={i} set={s} phase={phase} onChange={updateSet(i)} />
        ))}
      </ol>
    </Card>
  );
}
