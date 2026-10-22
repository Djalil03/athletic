import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ExerciseCardDto, ExerciseHistoryDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { Badge, Card, Spinner } from '@/shared/ui';
import { ExerciseHistoryCard } from './ExerciseHistoryCard';
import { ExercisePhotos } from './ExercisePhotos';
import { MuscleMap } from './MuscleMap';

interface Props {
  card: ExerciseCardDto;
  /** undefined while loading. */
  history: ExerciseHistoryDto | undefined;
  /** The sheet puts its title in the header itself. */
  showTitle?: boolean;
  /** Under the header: what the athlete can do with it (their own exercise, task 028). */
  extra?: ReactNode;
}

/**
 * Everything about an exercise (task 027, SPEC exercise-catalog 7): names, kind, the two
 * positions, the muscles in words, how it is done, and how it goes for the athlete.
 */
export function ExerciseCard({ card: c, history, showTitle = true, extra }: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const words = (keys: string[]) =>
    keys.map((m) => t(`catalog.muscle.${m}`).toLocaleLowerCase(locale)).join(', ');

  return (
    <article className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        {showTitle && <h1 className="title m-0">{c.name}</h1>}
        {c.aliases.length > 0 && (
          <p className="caption m-0 text-ink-muted">{c.aliases.join(' · ')}</p>
        )}
        <div className="flex flex-wrap gap-1.5">
          <Badge>{t(`catalog.category.${c.category}`)}</Badge>
          {c.level && <Badge>{t(`catalog.level.${c.level}`)}</Badge>}
          {c.equipment
            .filter((e) => e !== 'body-only' || c.equipment.length === 1)
            .map((e) => (
              <Badge key={e}>{t(`catalog.equipment.${e}`)}</Badge>
            ))}
        </div>
        {c.translationStatus === 'machine' && (
          <p className="caption m-0 text-ink-muted">{t('card.draft')}</p>
        )}
      </header>
      {extra}

      <ExercisePhotos images={c.images} name={c.name} />

      <section className="flex flex-col gap-2" aria-label={t('card.muscles')}>
        {/* On a card: the regions hold their contrast against surface (task 030). */}
        {c.primaryMuscles.length > 0 && (
          <Card tone="flat" className="py-4">
            <MuscleMap primary={c.primaryMuscles} secondary={c.secondaryMuscles} />
          </Card>
        )}
        {c.primaryMuscles.length > 0 && (
          <p className="body m-0">
            <span className="text-ink-muted">{t('card.primary')}: </span>
            {words(c.primaryMuscles)}
          </p>
        )}
        {c.secondaryMuscles.length > 0 && (
          <p className="body m-0">
            <span className="text-ink-muted">{t('card.secondary')}: </span>
            {words(c.secondaryMuscles)}
          </p>
        )}
      </section>

      {c.steps.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby={`${c.id}-how`}>
          <h3 id={`${c.id}-how`} className="heading m-0">
            {t('card.how')}
          </h3>
          <ol className="m-0 flex list-decimal flex-col gap-2 pl-6 marker:text-ink-muted">
            {c.steps.map((s, i) => (
              <li key={i} className="body pl-1">
                {s}
              </li>
            ))}
          </ol>
        </section>
      )}

      {history ? (
        <ExerciseHistoryCard history={history} bodyweightLoaded={c.bodyweightLoaded} />
      ) : (
        <Spinner />
      )}
    </article>
  );
}
