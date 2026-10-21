import { useTranslation } from 'react-i18next';
import type { PlannedExerciseDto } from '../api/generated/model';
import { kg } from '../lib/phase';

export interface SetEntry {
  load: string;
  reps: number;
  done: boolean;
}

export interface ExerciseEntry {
  exerciseId: string;
  sets: SetEntry[];
}

export function initialEntry(p: PlannedExerciseDto, exerciseId = p.exercise.id): ExerciseEntry {
  const planned =
    exerciseId === p.exercise.id && p.prescribedLoad !== null && p.prescribedLoad !== undefined;
  return {
    exerciseId,
    sets: Array.from({ length: p.sets }, () => ({
      load: planned ? String(p.prescribedLoad) : '',
      reps: p.repsMin,
      done: false,
    })),
  };
}

interface Props {
  planned: PlannedExerciseDto;
  entry: ExerciseEntry;
  accent: string;
  onChange: (entry: ExerciseEntry) => void;
}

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
          <label className="flex items-center gap-3 text-sm text-dust">
            {t('today.swap')}
            <select
              value={entry.exerciseId}
              onChange={(e) => onChange(initialEntry(planned, e.target.value))}
              className="h-10 min-w-0 flex-1 rounded-xl border border-rail bg-mat-raised px-3 text-chalk"
            >
              <option value={planned.exercise.id}>{planned.exercise.name}</option>
              {planned.alternatives.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>

      <ol className="flex flex-col gap-2">
        {entry.sets.map((s, i) => (
          <li
            key={i}
            className="flex items-center gap-2 rounded-2xl bg-floor/60 px-2.5 py-2 sm:gap-3 sm:px-3"
          >
            <span className="numeral w-5 shrink-0 text-center text-sm text-dust" aria-hidden>
              {i + 1}
            </span>
            <label className="flex items-center gap-1.5">
              <input
                type="number"
                inputMode="decimal"
                step="1.25"
                min="0"
                value={s.load}
                onChange={(e) => updateSet(i, { load: e.target.value })}
                aria-label={`${t('today.set', { n: i + 1 })}, ${t('today.kg')}`}
                className="numeral h-11 w-[5.25rem] rounded-xl border border-rail bg-mat px-1.5 text-center text-base text-chalk focus:border-chalk focus:outline-none"
              />
              <span className="text-xs text-dust">{t('today.kg')}</span>
            </label>
            <div className="ml-auto flex items-center">
              <button
                type="button"
                aria-label={t('today.lessReps')}
                onClick={() => updateSet(i, { reps: Math.max(0, s.reps - 1) })}
                className="size-9 rounded-full text-xl text-dust hover:bg-mat-raised hover:text-chalk"
              >
                −
              </button>
              <span className="numeral w-8 text-center text-xl" aria-live="polite">
                {s.reps}
              </span>
              <button
                type="button"
                aria-label={t('today.moreReps')}
                onClick={() => updateSet(i, { reps: s.reps + 1 })}
                className="size-9 rounded-full text-xl text-dust hover:bg-mat-raised hover:text-chalk"
              >
                +
              </button>
            </div>
            <button
              type="button"
              role="checkbox"
              aria-checked={s.done}
              aria-label={t('today.set', { n: i + 1 })}
              onClick={() => updateSet(i, { done: !s.done })}
              className="grid size-10 shrink-0 place-items-center rounded-full border-2 transition-colors"
              style={{ borderColor: accent, background: s.done ? accent : 'transparent' }}
            >
              <span
                className={`block size-3 rounded-full ${s.done ? 'bg-floor' : 'bg-transparent'}`}
              />
            </button>
          </li>
        ))}
      </ol>
    </article>
  );
}
