import { useRouter } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ExerciseCard } from '@/entities/exercise';
import { OwnExerciseActions } from '@/features/pick-exercise';
import { useGetExercise, useGetExerciseHistory } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, Spinner } from '@/shared/ui';

/**
 * /exercises/:slug (task 027): the exercise card as a page — a link to keep or share, and where
 * «Прогресс» leads. In the notebook and the picker the same card opens over them instead.
 */
export function ExercisePage({ idOrSlug }: { idOrSlug: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const card = useGetExercise(idOrSlug);
  const history = useGetExerciseHistory(card.data?.id ?? '', { query: { enabled: !!card.data } });

  return (
    <div className="flex flex-col gap-4">
      <Button
        variant="ghost"
        className="-ml-3 self-start"
        onClick={() =>
          window.history.length > 1 ? router.history.back() : void router.navigate({ to: '/' })
        }
      >
        <ArrowLeft size={20} strokeWidth={2.4} aria-hidden />
        {t('card.back')}
      </Button>
      {card.error ? (
        <ErrorNote>{errorText(t, card.error)}</ErrorNote>
      ) : !card.data ? (
        <Spinner />
      ) : (
        <ExerciseCard
          card={card.data}
          history={history.data}
          extra={
            <OwnExerciseActions card={card.data} onGone={() => void router.navigate({ to: '/' })} />
          }
        />
      )}
    </div>
  );
}
