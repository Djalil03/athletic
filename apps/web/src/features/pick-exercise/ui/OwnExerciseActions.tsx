import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ApiError,
  getGetExerciseQueryKey,
  getListExercisesQueryKey,
  useDeleteOwnExercise,
  useUpdateOwnExercise,
  type ExerciseCardDto,
} from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, toast } from '@/shared/ui';
import { OwnExerciseSheet } from './OwnExerciseSheet';

/**
 * On the card of an athlete's own exercise (task 028): «Изменить», «Удалить» — or «Скрыть» once
 * something was logged with it — and «Есть в каталоге: …» when a shared one looks the same.
 */
export function OwnExerciseActions({
  card,
  onGone,
}: {
  card: ExerciseCardDto;
  /** Deleted or hidden: the card has nothing to show any more. */
  onGone: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const remove = useDeleteOwnExercise();
  const hide = useUpdateOwnExercise();
  const inUse = remove.error instanceof ApiError && remove.error.message === 'exercise_in_use';
  if (!card.own) return null;

  const refresh = () => void qc.invalidateQueries({ queryKey: getListExercisesQueryKey() });

  return (
    <div className="flex flex-col gap-3">
      {card.similarTo && (
        <p className="body-sm m-0 text-ink-muted">
          {t('own.similar')}{' '}
          <Link
            to="/exercises/$slug"
            params={{ slug: card.similarTo.slug }}
            className="text-ink underline underline-offset-4"
          >
            {card.similarTo.name}
          </Link>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setEditing(true)}>
          {t('own.edit')}
        </Button>
        {!inUse && (
          <Button
            variant="ghost"
            loading={remove.isPending}
            loadingText={t('today.saving')}
            onClick={() =>
              void remove
                .mutateAsync({ id: card.id })
                .then(() => {
                  refresh();
                  toast(t('own.deleted'));
                  onGone();
                })
                .catch(() => undefined)
            }
          >
            {t('own.delete')}
          </Button>
        )}
      </div>
      {inUse && (
        <div className="flex flex-col items-start gap-2">
          <p className="body-sm m-0 text-ink-muted">{t('own.inUse')}</p>
          <Button
            variant="secondary"
            loading={hide.isPending}
            loadingText={t('today.saving')}
            onClick={() =>
              void hide.mutateAsync({ id: card.id, data: { hidden: true } }).then(() => {
                refresh();
                toast(t('own.hidden'));
                onGone();
              })
            }
          >
            {t('own.hide')}
          </Button>
        </div>
      )}
      {remove.error && !inUse ? <ErrorNote>{errorText(t, remove.error)}</ErrorNote> : null}
      <OwnExerciseSheet
        open={editing}
        onOpenChange={setEditing}
        initial={{ card }}
        onSaved={(saved) => {
          qc.setQueryData(getGetExerciseQueryKey(card.id), saved);
          setEditing(false);
        }}
      />
    </div>
  );
}
