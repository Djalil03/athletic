import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useDeleteWorkout, type WorkoutHistoryItemDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, formatDay } from '@/shared/lib';
import { Button, ErrorNote, Sheet, toast } from '@/shared/ui';
import { isLocked, refreshAfterEdit } from '../lib/invalidate';

interface Props {
  workout: WorkoutHistoryItemDto;
  /**
   * Where the session goes: back into this week (it is still running), a skip (the week closed
   * after it), or nowhere (a free workout).
   */
  after: 'back' | 'skip' | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** "Удалить тренировку {date}?" (task 022, SPEC notebook E3): what happens to the session says how. */
export function DeleteWorkoutSheet({ workout, after, open, onOpenChange }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const remove = useDeleteWorkout();

  const go = async () => {
    const done = await remove
      .mutateAsync({ workoutId: workout.id })
      .then(() => true)
      .catch((error: unknown) => {
        if (isLocked(error)) {
          toast(t('errors.workout_locked'), 'error');
          void refreshAfterEdit(qc);
          onOpenChange(false);
        }
        return false;
      });
    if (!done) return;
    await refreshAfterEdit(qc);
    onOpenChange(false);
    toast(t('correct.deleted'));
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) remove.reset();
        onOpenChange(next);
      }}
      title={t('correct.deleteTitle', { date: formatDay(workout.performedOn, currentLocale()) })}
      closeLabel={t('week.close')}
      footer={
        <div className="flex flex-col gap-2">
          {remove.error && !isLocked(remove.error) ? (
            <ErrorNote>{errorText(t, remove.error)}</ErrorNote>
          ) : null}
          <Button
            variant="primary"
            size="lg"
            block
            onClick={() => void go()}
            loading={remove.isPending}
            loadingText={t('today.saving')}
          >
            {t('correct.deleteGo')}
          </Button>
          <Button variant="ghost" block onClick={() => onOpenChange(false)}>
            {t('week.cancel')}
          </Button>
        </div>
      }
    >
      {after && (
        <p className="body m-0">
          {t(after === 'back' ? 'correct.deleteBack' : 'correct.deleteSkip')}
        </p>
      )}
    </Sheet>
  );
}
