import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { Play } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getListMyWorkoutsQueryKey,
  useDeleteMyWorkout,
  useListMyWorkouts,
  useUpdateMyWorkout,
  type MyWorkoutDto,
} from '@/shared/api';
import { errorText, fieldErrorsOf, type FieldErrors } from '@/shared/lib';
import { Badge, Button, Card, ErrorNote, Spinner, toast } from '@/shared/ui';
import { MyWorkoutEditor, type EditedWorkout } from './MyWorkoutEditor';

/** A workout of one's own: its exercises as chips, «Начать», «Изменить». */
function MyWorkoutCard({ workout: w }: { workout: MyWorkoutDto }) {
  const { t } = useTranslation();
  return (
    <Card tone="raised" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h2 className="title m-0">{w.name}</h2>
        <ul
          className="m-0 flex list-none flex-wrap gap-1.5 p-0"
          aria-label={t('myWorkouts.exercises')}
        >
          {w.exercises.map((e) => (
            <li key={e.id}>
              <Badge>{e.exercise.name}</Badge>
            </li>
          ))}
        </ul>
        {w.inPrograms > 0 && (
          <span className="body-sm text-ink-muted">{t('myWorkouts.inProgram')}</span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="primary">
          <Link to="/workout/own/$sessionId" params={{ sessionId: w.id }}>
            <Play size={18} strokeWidth={2.4} aria-hidden />
            {t('myWorkouts.start')}
          </Link>
        </Button>
        <Button asChild variant="secondary">
          <Link to="/my-workouts/$id" params={{ id: w.id }}>
            {t('myWorkouts.edit')}
          </Link>
        </Button>
      </div>
    </Card>
  );
}

/**
 * «Мои тренировки» (task 038, SPEC programs 5): the athlete's own sessions to run on their own or
 * to build a programme of; made from a free workout («Сохранить как мою тренировку»).
 */
export function MyWorkoutsPage() {
  const { t } = useTranslation();
  const list = useListMyWorkouts();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link to="/programs" className="body-sm text-ink-muted no-underline hover:text-ink">
          {t('programs.title')}
        </Link>
        <h1 className="display m-0">{t('myWorkouts.title')}</h1>
        <p className="body m-0 text-ink-muted">{t('myWorkouts.hint')}</p>
      </div>
      {list.error ? (
        <ErrorNote>{errorText(t, list.error)}</ErrorNote>
      ) : !list.data ? (
        <Spinner />
      ) : (
        <>
          {list.data.length > 0 && (
            <Button asChild variant="primary" size="lg" block>
              <Link to="/my-program/new">{t('myWorkouts.buildProgram')}</Link>
            </Button>
          )}
          {list.data.length === 0 && (
            <Card tone="flat" className="flex flex-col items-start gap-3">
              <p className="body m-0">{t('myWorkouts.empty')}</p>
              <Button asChild variant="secondary">
                <Link to="/workout/free">{t('myWorkouts.freeWorkout')}</Link>
              </Button>
            </Card>
          )}
          {list.data.map((w) => (
            <MyWorkoutCard key={w.id} workout={w} />
          ))}
        </>
      )}
    </div>
  );
}

const editedOf = (w: MyWorkoutDto): EditedWorkout => ({
  name: w.name,
  exercises: w.exercises.map((e) => ({
    id: e.id,
    exercise: e.exercise,
    sets: e.sets,
    repsMin: e.repsMin,
    repsMax: e.repsMax,
  })),
});

/** «Изменить»: the template editor, «Сохранить» and «Удалить» (refused while a programme has it). */
export function MyWorkoutEditPage({ id }: { id: string }) {
  const { t } = useTranslation();
  const list = useListMyWorkouts();
  const workout = list.data?.find((w) => w.id === id);

  if (list.error) return <ErrorNote>{errorText(t, list.error)}</ErrorNote>;
  if (!list.data) return <Spinner />;
  if (!workout) return <ErrorNote>{t('errors.my_workout_not_found')}</ErrorNote>;
  return <EditSession key={workout.id} workout={workout} />;
}

function EditSession({ workout }: { workout: MyWorkoutDto }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const update = useUpdateMyWorkout();
  const remove = useDeleteMyWorkout();
  const [form, setForm] = useState(() => editedOf(workout));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [confirming, setConfirming] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(editedOf(workout));
  const back = () => void navigate({ to: '/my-workouts' });

  const save = async () => {
    try {
      await update.mutateAsync({
        id: workout.id,
        data: {
          name: form.name,
          exercises: form.exercises.map((e) => ({
            id: e.id,
            exerciseId: e.exercise.id,
            sets: e.sets,
            repsMin: e.repsMin,
            repsMax: e.repsMax,
          })),
        },
      });
      setErrors({});
      await qc.invalidateQueries({ queryKey: getListMyWorkoutsQueryKey() });
      toast(t('myWorkouts.saved'));
      back();
    } catch (error) {
      setErrors(fieldErrorsOf(error) ?? {});
    }
  };
  const destroy = async () => {
    const done = await remove
      .mutateAsync({ id: workout.id })
      .then(() => true)
      .catch(() => false);
    if (!done) {
      setConfirming(false);
      return;
    }
    await qc.invalidateQueries({ queryKey: getListMyWorkoutsQueryKey() });
    toast(t('myWorkouts.deleted'));
    back();
  };

  return (
    <div className="flex flex-col gap-6">
      <Link to="/my-workouts" className="body-sm text-ink-muted no-underline hover:text-ink">
        {t('myWorkouts.title')}
      </Link>
      <h1 className="display m-0">{workout.name}</h1>
      <MyWorkoutEditor value={form} onChange={setForm} errors={errors} />

      <div className="flex flex-col gap-3">
        {workout.inPrograms > 0 && (
          <p className="body-sm m-0 text-ink-muted">{t('myWorkouts.inProgramHint')}</p>
        )}
        {remove.error ? <ErrorNote>{errorText(t, remove.error)}</ErrorNote> : null}
        {confirming ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              {t('adminUi.cancel')}
            </Button>
            <Button
              variant="secondary"
              className="text-danger"
              loading={remove.isPending}
              onClick={() => void destroy()}
            >
              {t('myWorkouts.confirmDelete')}
            </Button>
          </div>
        ) : (
          <Button
            variant="ghost"
            className="self-start"
            disabled={workout.inPrograms > 0}
            onClick={() => setConfirming(true)}
          >
            {t('myWorkouts.delete')}
          </Button>
        )}
      </div>

      <div className="sticky bottom-[calc(var(--nav-h)+var(--space-3))] z-20 -mx-2 flex flex-col gap-2 rounded-xl bg-glass p-2 shadow-lg [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)] md:bottom-4">
        {Object.keys(errors).length > 0 && <ErrorNote>{t('adminUi.fixErrors')}</ErrorNote>}
        <Button
          variant="primary"
          size="lg"
          block
          disabled={!dirty || form.exercises.length === 0}
          loading={update.isPending}
          onClick={() => void save()}
        >
          {t('myWorkouts.save')}
        </Button>
      </div>
    </div>
  );
}
