import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LoggedExercises } from '@/features/log-workout';
import { useGetTodaySession, type WorkoutResultDto } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, Spinner } from '@/shared/ui';
import { WorkoutResult } from '@/widgets/workout-result';
import { SessionView } from './SessionView';

interface Logged {
  result: WorkoutResultDto;
  exercises: LoggedExercises;
  position: { block: number; week: number };
}

/**
 * A session of the current week, opened from Today (task 019): its plan, done and logged here,
 * then the result. A session already done or skipped (another tab, a stale link) is not open.
 */
export function WorkoutPage({ sessionId }: { sessionId: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const day = useGetTodaySession(sessionId);
  const [logged, setLogged] = useState<Logged | null>(null);

  if (logged) {
    return (
      <WorkoutResult
        result={logged.result}
        exercises={logged.exercises}
        position={logged.position}
        loggedSessionId={sessionId}
        onDone={() => void navigate({ to: '/' })}
      />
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
    <SessionView
      key={plan.sessionId}
      plan={plan}
      onLogged={(result, exercises) =>
        setLogged({ result, exercises, position: plan.userProgram.position })
      }
    />
  );
}
