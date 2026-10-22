import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useGetExercise, useGetExerciseHistory, type ExerciseCardDto } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, Sheet, Spinner } from '@/shared/ui';
import { ExerciseCard } from './ExerciseCard';

interface Props {
  /** The exercise to show; null = closed. */
  exercise: { id: string; name: string } | null;
  onClose: () => void;
  /** "Добавить в тренировку" / "Заменить на это" when opened while picking (task 027). */
  action?: { label: string; onClick: () => void };
  /** Under the card header, e.g. «Изменить» of an own exercise; close() closes the sheet. */
  extra?: (card: ExerciseCardDto, close: () => void) => ReactNode;
}

/**
 * The exercise card over what is open (the notebook, the picker): closing it returns there with
 * nothing lost. Its own address is /exercises/:slug for a link to keep.
 */
export function ExerciseCardSheet({ exercise, onClose, action, extra }: Props) {
  const { t } = useTranslation();
  return (
    <Sheet
      open={exercise !== null}
      onOpenChange={(open) => !open && onClose()}
      title={exercise?.name ?? ''}
      closeLabel={t('week.close')}
      size="full"
      footer={
        action && (
          <Button variant="primary" size="lg" block onClick={action.onClick}>
            {action.label}
          </Button>
        )
      }
    >
      {exercise && <CardBody id={exercise.id} extra={extra && ((c) => extra(c, onClose))} />}
    </Sheet>
  );
}

function CardBody({ id, extra }: { id: string; extra?: (card: ExerciseCardDto) => ReactNode }) {
  const { t } = useTranslation();
  const card = useGetExercise(id);
  const history = useGetExerciseHistory(id);
  if (card.error) return <ErrorNote>{errorText(t, card.error)}</ErrorNote>;
  if (!card.data) return <Spinner />;
  // A little room inside the scrolling sheet, so the photos are not cut by its scrollbar.
  return (
    <div className="px-1">
      <ExerciseCard
        card={card.data}
        history={history.data}
        showTitle={false}
        extra={extra?.(card.data)}
      />
    </div>
  );
}
