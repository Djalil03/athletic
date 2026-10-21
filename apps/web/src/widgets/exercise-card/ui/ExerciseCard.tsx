import { useTranslation } from 'react-i18next';
import { initialEntry, type ExerciseEntry, type SetEntry } from '@/entities/workout';
import { SetRow } from '@/features/log-set';
import { SwapExercise } from '@/features/swap-exercise';
import type { PlannedExerciseDto } from '@/shared/api';
import { kg } from '@/shared/lib';

interface Props {
  planned: PlannedExerciseDto;
  entry: ExerciseEntry;
  accent: string;
  onChange: (entry: ExerciseEntry) => void;
}

/** One exercise of today's session: the prescribed weight, sets × reps and the set rows. */
export function ExerciseCard({ planned, entry, accent, onChange }: Props) {
  const { t } = useTranslation();
  const swapped = entry.exerciseId !== planned.exercise.id;
  const current = swapped
    ? planned.alternatives.find((a) => a.id === entry.exerciseId)!
    : planned.exercise;
  const reps =
    planned.repsMin === planned.repsMax
      ? `${planned.repsMin}`
      : `${planned.repsMin}–${planned.repsMax}`;
  const showPlan = !swapped && !planned.needsOneRepMax && planned.prescribedLoad !== null;

  const updateSet = (i: number, patch: Partial<SetEntry>) =>
    onChange({ ...entry, sets: entry.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  return (
    <article className="flex flex-col gap-5 rounded-3xl bg-mat p-5 sm:p-6">
      <header className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          <h3 className="text-lg font-semibold leading-snug">{current.name}</h3>
          {planned.modifiers?.pause && (
            <span className="shrink-0 rounded-full border border-rail px-3 py-1 text-xs text-dust">
              {t('today.pause', { s: planned.modifiers.pause.seconds })}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          {showPlan ? (
            <p className="numeral text-5xl font-bold sm:text-6xl" style={{ color: accent }}>
              {planned.belowBodyweight || planned.prescribedLoad === 0 ? (
                <span className="text-3xl">{t('today.unweighted')}</span>
              ) : (
                <>
                  {current.bodyweightLoaded ? '+' : ''}
                  {kg(planned.prescribedLoad!)}
                  <span className="ml-1 text-2xl font-semibold">{t('today.kg')}</span>
                </>
              )}
            </p>
          ) : null}
          <p className="numeral text-2xl font-semibold text-chalk">
            {planned.sets} × {reps}
          </p>
          {showPlan && planned.percent !== null && planned.percent !== undefined && (
            <p className="pb-1 text-sm text-dust">
              {t('today.percentOf1rm', { p: Math.round(planned.percent * 100) })}
            </p>
          )}
        </div>
        {!showPlan && <p className="text-sm text-dust">{t('today.chooseWeight')}</p>}

        {planned.alternatives.length > 0 && (
          <SwapExercise
            planned={planned}
            value={entry.exerciseId}
            onSwap={(exerciseId) => onChange(initialEntry(planned, exerciseId))}
          />
        )}
      </header>

      <ol className="flex flex-col gap-2">
        {entry.sets.map((s, i) => (
          <SetRow key={i} index={i} set={s} accent={accent} onChange={(p) => updateSet(i, p)} />
        ))}
      </ol>
    </article>
  );
}
