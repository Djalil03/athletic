import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useGetOneRepMaxHistory,
  useListProgressExercises,
  type ProgressExerciseDto,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, formatDay, formatKg, formatSignedKg } from '@/shared/lib';
import {
  Button,
  Card,
  ErrorNote,
  SegmentedControl,
  Select,
  Spinner,
  StatNumber,
} from '@/shared/ui';
import { BodyWeightCard } from './BodyWeightCard';
import { OneRepMaxChart } from './OneRepMaxChart';
import { WorkoutHistory } from './WorkoutHistory';

/** Exercise names are long: two fit the segmented control at phone width, the rest go to a list. */
const SEGMENTS = 2;

export function ProgressPage({ day }: { day?: string }) {
  const { t } = useTranslation();
  const exercises = useListProgressExercises();
  const [picked, setPicked] = useState<string | null>(null);

  if (exercises.error) return <ErrorNote>{errorText(t, exercises.error)}</ErrorNote>;
  if (!exercises.data) return <Spinner />;

  const list = exercises.data;
  // The server puts the default first: a main lift of the running programme, longest history.
  const current = list.find((e) => e.exerciseId === picked) ?? list[0];
  // Main lifts as segments (only when there are at least two), everything else in a list.
  const main = list.filter((e) => e.main).slice(0, SEGMENTS);
  const segments = main.length > 1 ? main : [];
  const segmentIds = new Set(segments.map((e) => e.exerciseId));

  return (
    <div className="flex flex-col gap-6">
      <h1 className="display m-0">{t('progress.title')}</h1>

      {current ? (
        <>
          {segments.length > 0 && (
            <SegmentedControl
              label={t('progress.exercise')}
              value={segmentIds.has(current.exerciseId) ? current.exerciseId : ''}
              onChange={setPicked}
              options={segments.map((e) => ({ value: e.exerciseId, label: e.name }))}
            />
          )}
          {list.length > segments.length && (
            <Select
              label={segments.length > 0 ? t('progress.otherExercise') : t('progress.exercise')}
              value={segmentIds.has(current.exerciseId) ? '' : current.exerciseId}
              placeholder={t('progress.otherExercise')}
              hideLabel={segments.length > 0}
              onChange={setPicked}
              options={list
                .filter((e) => !segmentIds.has(e.exerciseId))
                .map((e) => ({ value: e.exerciseId, label: e.name }))}
            />
          )}
          <StrengthCard key={current.exerciseId} exercise={current} />
        </>
      ) : (
        <Card tone="flat" className="flex flex-col items-start gap-4">
          <p className="body m-0">{t('progress.empty')}</p>
          <Button asChild variant="primary">
            <Link to="/">{t('progress.toToday')}</Link>
          </Button>
        </Card>
      )}

      <BodyWeightCard />
      <WorkoutHistory day={day} />
    </div>
  );
}

/** The chosen lift: its 1RM large (and the added weight for pull-ups / dips), the chart. */
function StrengthCard({ exercise: e }: { exercise: ProgressExerciseDto }) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const history = useGetOneRepMaxHistory({ exerciseId: e.exerciseId });
  const kg = t('today.kg');

  return (
    <Card tone="raised" className="flex flex-col gap-5">
      <div className="flex flex-col gap-4">
        {/* How it is done and my history of it (task 027). */}
        <Link
          to="/exercises/$slug"
          params={{ slug: e.exerciseId }}
          className="label self-start text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
        >
          {t('card.open')}: {e.name}
        </Link>
        <StatNumber
          size="xl"
          tone="accent"
          label={e.bodyweightLoaded ? t('progress.oneRepMaxTotal') : t('progress.oneRepMax')}
          value={typeof e.oneRepMax === 'number' ? formatKg(e.oneRepMax, locale) : '—'}
          unit={kg}
          delta={
            e.change
              ? {
                  value: `${formatSignedKg(e.change.kg, locale)} ${kg}`,
                  direction: e.change.kg > 0 ? 'up' : e.change.kg < 0 ? 'down' : 'flat',
                  label: t('progress.since', { date: formatDay(e.change.since, locale) }),
                }
              : undefined
          }
        />
        {e.bodyweightLoaded && typeof e.addedOneRepMax === 'number' && (
          <StatNumber
            label={t('progress.added')}
            value={formatSignedKg(e.addedOneRepMax, locale)}
            unit={kg}
          />
        )}
      </div>
      {history.error ? <ErrorNote>{errorText(t, history.error)}</ErrorNote> : null}
      {history.data ? (
        history.data.length > 0 && <OneRepMaxChart points={history.data} name={e.name} />
      ) : (
        <div className="h-[220px]" aria-busy />
      )}
    </Card>
  );
}
