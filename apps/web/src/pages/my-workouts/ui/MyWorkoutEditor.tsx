import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExercisePicker } from '@/features/pick-exercise';
import type { ExerciseDto } from '@/shared/api';
import type { FieldErrors } from '@/shared/lib';
import { Button, Card, FieldError, IconButton, Stepper, TextField } from '@/shared/ui';

/** One exercise of «моя тренировка» as the editor holds it. */
export interface EditedExercise {
  /** The slot when it exists: its weight stays with it. */
  id: string | null;
  exercise: ExerciseDto;
  sets: number;
  repsMin: number;
  repsMax: number;
}

export interface EditedWorkout {
  name: string;
  exercises: EditedExercise[];
}

interface Props {
  value: EditedWorkout;
  onChange: (value: EditedWorkout) => void;
  /** The API's, by path: `exercises.1.repsMax`. */
  errors: FieldErrors;
}

type Picking = { mode: 'add' } | { mode: 'replace'; index: number };

/**
 * «Моя тренировка» as a template (task 038, SPEC programs 5): the notebook's actions without the
 * ticks and the rest — add, remove, move, replace an exercise, its sets and its rep range.
 */
export function MyWorkoutEditor({ value: w, onChange, errors }: Props) {
  const { t } = useTranslation();
  const [picking, setPicking] = useState<Picking | null>(null);
  const msg = (path: string) => (errors[path] ? t(`fieldErrors.${errors[path]}`) : undefined);
  const setExercise = (i: number, patch: Partial<EditedExercise>) =>
    onChange({ ...w, exercises: w.exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)) });
  const move = (i: number, delta: -1 | 1) => {
    const next = [...w.exercises];
    const [item] = next.splice(i, 1);
    next.splice(i + delta, 0, item);
    onChange({ ...w, exercises: next });
  };
  const replacing = picking?.mode === 'replace' ? w.exercises[picking.index] : null;

  return (
    <div className="flex flex-col gap-4">
      <TextField
        label={t('myWorkouts.name')}
        value={w.name}
        maxLength={80}
        onChange={(e) => onChange({ ...w, name: e.target.value })}
        error={msg('name')}
      />
      <ol className="m-0 flex list-none flex-col gap-3 p-0" aria-label={t('myWorkouts.exercises')}>
        {w.exercises.map((e, i) => {
          const p = `exercises.${String(i)}`;
          const error =
            msg(`${p}.exerciseId`) ??
            msg(`${p}.sets`) ??
            msg(`${p}.repsMin`) ??
            msg(`${p}.repsMax`) ??
            msg(p);
          return (
            <li key={`${e.id ?? 'new'}-${String(i)}`}>
              <Card tone="raised" className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setPicking({ mode: 'replace', index: i })}
                    className="heading min-w-0 cursor-pointer text-left underline decoration-line-strong decoration-1 underline-offset-4 hover:decoration-ink"
                    aria-label={t('myWorkouts.replace', { name: e.exercise.name })}
                  >
                    {e.exercise.name}
                  </button>
                  <div className="flex shrink-0 gap-1">
                    <IconButton
                      variant="secondary"
                      aria-label={t('notebook.up')}
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    >
                      <ArrowUp size={18} strokeWidth={2.4} aria-hidden />
                    </IconButton>
                    <IconButton
                      variant="secondary"
                      aria-label={t('notebook.down')}
                      disabled={i === w.exercises.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown size={18} strokeWidth={2.4} aria-hidden />
                    </IconButton>
                    <IconButton
                      variant="secondary"
                      aria-label={t('myWorkouts.remove', { name: e.exercise.name })}
                      onClick={() =>
                        onChange({ ...w, exercises: w.exercises.filter((_, j) => j !== i) })
                      }
                    >
                      <X size={18} strokeWidth={2.4} aria-hidden />
                    </IconButton>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <div className="flex flex-col gap-1">
                    <span className="caption text-ink-muted">{t('myWorkouts.sets')}</span>
                    <Stepper
                      value={e.sets}
                      onChange={(sets) => setExercise(i, { sets })}
                      min={1}
                      max={10}
                      label={t('myWorkouts.setsOf', { name: e.exercise.name })}
                      decreaseLabel={t('myWorkouts.lessSets')}
                      increaseLabel={t('myWorkouts.moreSets')}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="caption text-ink-muted">{t('myWorkouts.reps')}</span>
                    <div className="flex flex-wrap items-center gap-1">
                      <Stepper
                        value={e.repsMin}
                        onChange={(repsMin) =>
                          setExercise(i, { repsMin, repsMax: Math.max(repsMin, e.repsMax) })
                        }
                        min={1}
                        max={30}
                        label={t('myWorkouts.repsFromOf', { name: e.exercise.name })}
                        decreaseLabel={t('today.lessReps')}
                        increaseLabel={t('today.moreReps')}
                      />
                      <span aria-hidden className="text-ink-muted">
                        –
                      </span>
                      <Stepper
                        value={e.repsMax}
                        onChange={(repsMax) =>
                          setExercise(i, { repsMax, repsMin: Math.min(e.repsMin, repsMax) })
                        }
                        min={1}
                        max={30}
                        label={t('myWorkouts.repsToOf', { name: e.exercise.name })}
                        decreaseLabel={t('today.lessReps')}
                        increaseLabel={t('today.moreReps')}
                      />
                    </div>
                  </div>
                </div>
                <span className="body-sm text-ink-muted">
                  {t('myWorkouts.range', { min: e.repsMin, max: e.repsMax })}
                </span>
                <FieldError>{error}</FieldError>
              </Card>
            </li>
          );
        })}
      </ol>
      <FieldError>{msg('exercises')}</FieldError>
      <Button
        variant="secondary"
        className="self-start"
        onClick={() => setPicking({ mode: 'add' })}
      >
        <Plus size={20} strokeWidth={2.4} aria-hidden />
        {t('notebook.addExercise')}
      </Button>

      <ExercisePicker
        open={picking !== null}
        onOpenChange={(open) => !open && setPicking(null)}
        title={
          replacing
            ? `${t('notebook.replace')}: ${replacing.exercise.name}`
            : t('notebook.addExerciseTitle')
        }
        exclude={replacing ? [replacing.exercise.id] : []}
        similarTo={replacing?.exercise.id}
        onPick={(exercise) => {
          if (picking?.mode === 'replace')
            // The same slot: the weight of another exercise is picked again anyway (SPEC 8).
            setExercise(picking.index, { exercise });
          else
            onChange({
              ...w,
              exercises: [...w.exercises, { id: null, exercise, sets: 3, repsMin: 8, repsMax: 12 }],
            });
          setPicking(null);
        }}
      />
    </div>
  );
}
