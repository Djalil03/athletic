import { Link, useNavigate } from '@tanstack/react-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LoggedExercises } from '@/features/log-workout';
import { RememberChangesSheet } from '@/features/remember-changes';
import { SaveMyWorkoutSheet } from '@/features/save-my-workout';
import {
  useGetTodaySession,
  useStartMyWorkout,
  type MyWorkoutPlanDto,
  type WorkoutResultDto,
} from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, Spinner, toast } from '@/shared/ui';
import { WorkoutNotebook } from '@/widgets/workout-notebook';
import { WorkoutResult } from '@/widgets/workout-result';

interface Logged {
  result: WorkoutResultDto;
  exercises: LoggedExercises;
  position: { block: number; week: number };
}

/**
 * A session of the current week, opened from Today (tasks 019, 020): the notebook, then the
 * result. A session already done or skipped (another tab, a stale link) is not open.
 */
export function WorkoutPage({
  sessionId,
  resume = false,
}: {
  sessionId: string;
  resume?: boolean;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const day = useGetTodaySession(sessionId);
  const [logged, setLogged] = useState<Logged | null>(null);
  // "Запомнить в программе?" goes over the result once, then is gone (021).
  const [asked, setAsked] = useState(false);
  const closeSheet = useCallback(() => setAsked(true), []);

  if (logged) {
    return (
      <>
        <WorkoutResult
          result={logged.result}
          exercises={logged.exercises}
          position={logged.position}
          loggedSessionId={sessionId}
          onDone={() => void navigate({ to: '/' })}
        />
        {!asked && (
          <RememberChangesSheet workoutId={logged.result.workoutId} onClose={closeSheet} />
        )}
      </>
    );
  }
  if (day.isPending) return <Spinner />;
  if (day.error || !day.data) {
    return (
      <section className="flex flex-col items-start gap-4">
        <ErrorNote>{errorText(t, day.error)}</ErrorNote>
        <Button asChild variant="secondary">
          <Link to="/">{t('nav.today')}</Link>
        </Button>
      </section>
    );
  }
  const plan = day.data;
  return (
    <WorkoutNotebook
      key={plan.sessionId}
      plan={plan}
      resume={resume}
      onCollapse={() => void navigate({ to: '/' })}
      onLogged={(result, exercises) =>
        setLogged({ result, exercises, position: plan.userProgram.position })
      }
    />
  );
}

/**
 * A workout outside the programme (SPEC notebook F1): an empty notebook, then «Сохранить как мою
 * тренировку?» (task 038) and back to Today.
 */
export function FreeWorkoutPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [logged, setLogged] = useState<{ workoutId: string; exercises: LoggedExercises } | null>(
    null,
  );
  const home = () => void navigate({ to: '/' });
  return (
    <>
      <WorkoutNotebook
        plan={null}
        onCollapse={home}
        onLogged={(result, exercises) => {
          toast(t('notebook.logged'));
          setLogged({ workoutId: result.workoutId, exercises });
        }}
      />
      {logged && (
        <SaveMyWorkoutSheet
          open
          onOpenChange={(open) => !open && home()}
          fromWorkoutId={logged.workoutId}
          exercises={Object.entries(logged.exercises).map(([id, e]) => ({
            exercise: { id, name: e.name, primaryMuscles: e.primaryMuscles },
            sets: null,
          }))}
          onSaved={home}
        />
      )}
    </>
  );
}

/**
 * «Моя тренировка» run on its own (task 038): its plan — sets, range, «в прошлый раз», the weights
 * by double progression — in the notebook, logged as a free workout that moves those weights.
 */
export function OwnWorkoutPage({ sessionId }: { sessionId: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const start = useStartMyWorkout();
  const [plan, setPlan] = useState<MyWorkoutPlanDto | null>(null);
  const { mutateAsync } = start;
  useEffect(() => {
    void mutateAsync({ id: sessionId })
      .then(setPlan)
      .catch(() => undefined);
  }, [mutateAsync, sessionId]);

  if (start.error) return <ErrorNote>{errorText(t, start.error)}</ErrorNote>;
  if (!plan) return <Spinner />;
  return (
    <WorkoutNotebook
      key={plan.sessionId}
      plan={null}
      own={plan}
      onCollapse={() => void navigate({ to: '/my-workouts' })}
      onLogged={() => {
        toast(t('notebook.logged'));
        void navigate({ to: '/my-workouts' });
      }}
    />
  );
}
