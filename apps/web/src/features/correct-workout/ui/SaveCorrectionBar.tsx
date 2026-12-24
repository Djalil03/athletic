import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCorrectWorkout } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, toast } from '@/shared/ui';
import { isLocked, refreshAfterEdit } from '../lib/invalidate';
import { isValidLoad, toEditBody, type Correction } from '../model/correction';

interface Props {
  workoutId: string;
  correction: Correction;
  onSaved: () => void;
  /** The block closed meanwhile: the feed is refreshed, the notebook should close. */
  onLocked: () => void;
  /** «Отмена»: back to the feed; with unsaved edits the page asks first. */
  onCancel: () => void;
}

/**
 * "Сохранить изменения" (task 022): the corrected weights, reps and note. The server recomputes
 * the outcome and the 1RM of this workout, as if it had been logged so.
 */
export function SaveCorrectionBar({ workoutId, correction, onSaved, onLocked, onCancel }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const save = useCorrectWorkout();
  const [badLoad, setBadLoad] = useState(false);

  const submit = async () => {
    const valid = correction.exercises.every((e) => e.sets.every((s) => isValidLoad(s.load)));
    setBadLoad(!valid);
    if (!valid) return;
    const res = await save
      .mutateAsync({ workoutId, data: toEditBody(correction) })
      .catch((error: unknown) => {
        if (isLocked(error)) {
          toast(t('errors.workout_locked'), 'error');
          void refreshAfterEdit(qc);
          onLocked();
        }
        return null;
      });
    if (!res) return;
    await refreshAfterEdit(qc);
    toast(t('correct.saved'));
    onSaved();
  };

  return (
    // The same glass panel as "Записать тренировку", right above the bottom navigation.
    <div className="sticky bottom-[calc(var(--nav-h)+var(--space-3))] z-20 -mx-2 flex flex-col gap-3 rounded-xl bg-glass p-2 shadow-lg [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)] md:bottom-4">
      {badLoad && <ErrorNote>{t('correct.badLoad')}</ErrorNote>}
      {save.error && !isLocked(save.error) ? (
        <ErrorNote>{errorText(t, save.error)}</ErrorNote>
      ) : null}
      <Button
        variant="primary"
        size="lg"
        block
        onClick={() => void submit()}
        loading={save.isPending}
        loadingText={t('today.saving')}
      >
        {t('correct.save')}
      </Button>
      <Button variant="secondary" block onClick={onCancel} disabled={save.isPending}>
        {t('correct.cancel')}
      </Button>
    </div>
  );
}
