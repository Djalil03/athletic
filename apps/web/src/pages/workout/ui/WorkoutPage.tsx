import { Link, useNavigate } from '@tanstack/react-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LoggedExercises } from '@/features/log-workout';
import { RememberChangesSheet } from '@/features/remember-changes';
import { useGetTodaySession, type WorkoutResultDto } from '@/shared/api';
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
export function WorkoutPage({ sessionId }: { sessionId: string }) {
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
      onLogged={(result, exercises) =>
        setLogged({ result, exercises, position: plan.userProgram.position })
      }
    />
  );
}

/** A workout outside the programme (SPEC notebook F1): an empty notebook, then back to Today. */
export function FreeWorkoutPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <WorkoutNotebook
      plan={null}
      onLogged={() => {
        toast(t('notebook.logged'));
        void navigate({ to: '/' });
      }}
    />
  );
}
