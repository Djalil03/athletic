import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getGetWorkoutQueryKey, useGetWorkout } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, Spinner, UnsavedChangesGuard } from '@/shared/ui';
import { CorrectWorkoutNotebook } from '@/widgets/workout-notebook';

/**
 * A saved workout opened from the feed with "Исправить" (task 022): the notebook in its
 * correcting mode, then back to the feed. One the block already closed on is not open.
 */
export function CorrectWorkoutPage({ workoutId }: { workoutId: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const workout = useGetWorkout(workoutId, { query: { staleTime: 0 } });
  // Edits not saved yet: «Отмена» and the menu ask first; after a save or a lock the page leaves freely.
  const [dirty, setDirty] = useState(false);
  const leaving = useRef(false);
  // The saved copy is dropped when the page is left, not before: a refused leave keeps the edits.
  useEffect(
    () => () => qc.removeQueries({ queryKey: getGetWorkoutQueryKey(workoutId) }),
    [qc, workoutId],
  );
  const toFeed = () => void navigate({ to: '/progress' });
  const back = () => {
    leaving.current = true;
    toFeed();
  };

  if (workout.isPending) return <Spinner />;
  if (workout.error || !workout.data?.editable) {
    return (
      <section className="flex flex-col items-start gap-4">
        <ErrorNote>
          {workout.error ? errorText(t, workout.error) : t('errors.workout_locked')}
        </ErrorNote>
        <Button asChild variant="secondary">
          <Link to="/progress">{t('correct.back')}</Link>
        </Button>
      </section>
    );
  }
  return (
    <>
      <UnsavedChangesGuard when={() => dirty && !leaving.current} />
      <CorrectWorkoutNotebook
        workout={workout.data}
        onSaved={back}
        onLocked={back}
        // The guard asks when there are edits; without them the feed opens at once.
        onCancel={toFeed}
        onDirtyChange={setDirty}
      />
    </>
  );
}
