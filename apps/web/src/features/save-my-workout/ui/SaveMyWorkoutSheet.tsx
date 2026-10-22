import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getListMyWorkoutsQueryKey, useCreateMyWorkout, type ExerciseDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, fieldErrorsOf } from '@/shared/lib';
import { Button, ErrorNote, Sheet, Stepper, TextField, toast } from '@/shared/ui';

/** What is saved: the exercises in the order done and how many sets each had. */
export interface SavedExercise {
  exercise: Pick<ExerciseDto, 'id' | 'name'> & { primaryMuscles?: string[] };
  /** Unknown when the server copies a logged workout. */
  sets: number | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exercises: readonly SavedExercise[];
  /** The logged workout to copy (the server reads it); else the exercises above are sent. */
  fromWorkoutId?: string;
  onSaved?: () => void;
}

/** «Спина и бицепс»: the two muscles the workout works most, after the date. */
export function defaultName(
  exercises: readonly SavedExercise[],
  t: (key: string, o?: Record<string, unknown>) => string,
  locale: string,
): string {
  const counts = new Map<string, number>();
  for (const e of exercises)
    for (const m of e.exercise.primaryMuscles ?? [])
      counts.set(m, (counts.get(m) ?? 0) + (e.sets ?? 1));
  const [a, b] = [...counts.entries()]
    .sort((x, y) => y[1] - x[1])
    .map(([m]) => t(`catalog.muscle.${m}`));
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(
    new Date(),
  );
  const muscles = a && b ? t('saveMine.twoMuscles', { a, b: b.toLocaleLowerCase(locale) }) : a;
  return muscles ? `${date} · ${muscles}` : date;
}

/**
 * «Сохранить как мою тренировку» (task 038, SPEC programs 5): a name (the date and the muscles by
 * default) and the rep range every exercise starts with (8–12, changed per exercise later).
 */
export function SaveMyWorkoutSheet({
  open,
  onOpenChange,
  exercises,
  fromWorkoutId,
  onSaved,
}: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const qc = useQueryClient();
  const create = useCreateMyWorkout();
  const [name, setName] = useState(() => defaultName(exercises, t, locale));
  const [range, setRange] = useState({ min: 8, max: 12 });
  const errors = fieldErrorsOf(create.error) ?? {};

  const save = async () => {
    const saved = await create
      .mutateAsync({
        data: {
          name,
          // From a logged workout the server takes its sets; the range is set right after.
          ...(fromWorkoutId
            ? { fromWorkoutId }
            : {
                exercises: exercises.map((e) => ({
                  exerciseId: e.exercise.id,
                  sets: Math.max(1, e.sets ?? 1),
                  repsMin: range.min,
                  repsMax: range.max,
                })),
              }),
        },
      })
      .catch(() => null);
    if (!saved) return;
    await qc.invalidateQueries({ queryKey: getListMyWorkoutsQueryKey() });
    toast(t('saveMine.saved', { name: saved.name }));
    onOpenChange(false);
    onSaved?.();
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('saveMine.title')}
      description={t('saveMine.hint')}
      closeLabel={t('week.close')}
      footer={
        <Button
          variant="primary"
          size="lg"
          block
          loading={create.isPending}
          disabled={exercises.length === 0 || !name.trim()}
          onClick={() => void save()}
        >
          {t('saveMine.save')}
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <TextField
          label={t('saveMine.name')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          error={errors.name ? t(`fieldErrors.${errors.name}`) : undefined}
        />
        {!fromWorkoutId && (
          <fieldset className="flex flex-col gap-2">
            <legend className="label mb-1">{t('saveMine.range')}</legend>
            <div className="flex flex-wrap items-center gap-3">
              <Stepper
                value={range.min}
                onChange={(min) => setRange((r) => ({ min, max: Math.max(min, r.max) }))}
                min={1}
                max={30}
                label={t('saveMine.repsFrom')}
                decreaseLabel={t('today.lessReps')}
                increaseLabel={t('today.moreReps')}
              />
              <span aria-hidden className="text-ink-muted">
                –
              </span>
              <Stepper
                value={range.max}
                onChange={(max) => setRange((r) => ({ min: Math.min(r.min, max), max }))}
                min={1}
                max={30}
                label={t('saveMine.repsTo')}
                decreaseLabel={t('today.lessReps')}
                increaseLabel={t('today.moreReps')}
              />
            </div>
          </fieldset>
        )}
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {exercises.map((e, i) => (
            <li
              key={`${e.exercise.id}-${String(i)}`}
              className="body-sm flex justify-between gap-3"
            >
              <span>{e.exercise.name}</span>
              <span className="font-numeral tabular-nums text-ink-muted">
                {fromWorkoutId
                  ? e.sets
                  : `${String(e.sets ?? 1)} × ${String(range.min)}–${String(range.max)}`}
              </span>
            </li>
          ))}
        </ul>
        {create.error && !errors.name ? <ErrorNote>{errorText(t, create.error)}</ErrorNote> : null}
      </div>
    </Sheet>
  );
}
