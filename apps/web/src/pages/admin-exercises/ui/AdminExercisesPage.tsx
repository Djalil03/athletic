import { ARM_MOVEMENTS, BASE_MOVEMENTS, EQUIPMENT, MUSCLES, type Locale } from '@athletic/core';
import { Link, Outlet, useNavigate, useParams } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { exerciseName } from '@/entities/exercise';
import { ExerciseEditor } from './ExerciseEditor';
import { useListAdminExercises, type AdminExerciseDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, searchText } from '@/shared/lib';
import { Button, ErrorNote, SegmentedControl, Spinner } from '@/shared/ui';
import { ReviewQueue } from './ReviewQueue';
import { UserExercises } from './UserExercises';

const select =
  'h-10 min-w-0 rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none';

/** Exercise library: list with search and filters on the left, the form on the right. */
export function AdminExercisesPage() {
  const { t } = useTranslation();
  const locale = currentLocale();
  const list = useListAdminExercises();
  const { exerciseId } = useParams({ strict: false });
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('');
  const [movement, setMovement] = useState('');
  const [equipment, setEquipment] = useState('');
  const [tab, setTab] = useState<'catalog' | 'user' | 'review'>('catalog');

  const shown = useMemo(() => {
    const q = searchText(query.trim());
    return (list.data ?? [])
      .filter(
        (e) => !muscle || [...e.primaryMuscles, ...e.secondaryMuscles].some((m) => m === muscle),
      )
      .filter((e) => !movement || e.movements.some((m) => m === movement))
      .filter((e) => !equipment || e.equipment.some((m) => m === equipment))
      .filter(
        (e) =>
          !q ||
          e.slug.includes(q) ||
          e.translations.some(
            (tr) =>
              searchText(tr.name).includes(q) ||
              searchText((tr.aliases ?? []).join(' ')).includes(q),
          ),
      )
      .sort((a, b) => exerciseName(a, locale).localeCompare(exerciseName(b, locale), locale));
  }, [list.data, query, muscle, movement, equipment, locale]);

  if (list.error) return <ErrorNote>{errorText(t, list.error)}</ErrorNote>;
  if (!list.data) return <Spinner />;

  const tabs = (
    <SegmentedControl
      label={t('adminUi.tabs')}
      value={tab}
      onChange={setTab}
      options={[
        { value: 'catalog', label: t('adminUi.tabCatalog') },
        { value: 'user', label: t('adminUi.tabUser') },
        { value: 'review', label: t('adminUi.tabReview') },
      ]}
    />
  );
  // The read-through takes the whole width: a card per exercise, no form beside it (task 029).
  if (tab === 'review')
    return (
      <div className="flex max-w-3xl flex-col gap-4">
        {tabs}
        <ReviewQueue />
      </div>
    );

  return (
    <div className="grid gap-6 md:grid-cols-[20rem_minmax(0,1fr)] lg:grid-cols-[22rem_minmax(0,1fr)]">
      <aside className={`flex-col gap-3 ${exerciseId ? 'hidden md:flex' : 'flex'}`}>
        {tabs}
        {tab === 'user' && <UserExercises />}
        <div className={tab === 'catalog' ? 'flex flex-col gap-3' : 'hidden'}>
          <Button asChild variant="primary" block>
            <Link to="/admin/exercises/$exerciseId" params={{ exerciseId: 'new' }}>
              {t('adminUi.newExercise')}
            </Link>
          </Button>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('adminUi.search')}
            aria-label={t('adminUi.search')}
            className={`${select} h-11`}
          />
          <div className="grid gap-2">
            <select
              aria-label={t('adminUi.allMuscles')}
              value={muscle}
              onChange={(e) => setMuscle(e.target.value)}
              className={select}
            >
              <option value="">{t('adminUi.allMuscles')}</option>
              {MUSCLES.map((m) => (
                <option key={m} value={m}>
                  {t(`catalog.muscle.${m}`)}
                </option>
              ))}
            </select>
            <select
              aria-label={t('adminUi.allMovements')}
              value={movement}
              onChange={(e) => setMovement(e.target.value)}
              className={select}
            >
              <option value="">{t('adminUi.allMovements')}</option>
              {[...BASE_MOVEMENTS, ...ARM_MOVEMENTS].map((m) => (
                <option key={m} value={m}>
                  {t(`catalog.movement.${m}`)}
                </option>
              ))}
            </select>
            <select
              aria-label={t('adminUi.allEquipment')}
              value={equipment}
              onChange={(e) => setEquipment(e.target.value)}
              className={select}
            >
              <option value="">{t('adminUi.allEquipment')}</option>
              {EQUIPMENT.map((m) => (
                <option key={m} value={m}>
                  {t(`catalog.equipment.${m}`)}
                </option>
              ))}
            </select>
          </div>
          <ul className="flex flex-col gap-1">
            {shown.map((e) => (
              <ExerciseRow key={e.id} exercise={e} locale={locale} />
            ))}
            {shown.length === 0 && (
              <li className="py-6 text-center text-sm text-ink-muted">
                {t('adminUi.nothingFound')}
              </li>
            )}
          </ul>
        </div>
      </aside>
      <section
        className={
          exerciseId ? 'flex min-w-0 flex-col gap-4' : 'hidden min-w-0 md:flex md:flex-col'
        }
      >
        {exerciseId && (
          <Link to="/admin/exercises" className="text-sm text-ink-muted hover:text-ink md:hidden">
            {t('adminUi.backToList')}
          </Link>
        )}
        <Outlet />
      </section>
    </div>
  );
}

function ExerciseRow({ exercise: e, locale }: { exercise: AdminExerciseDto; locale: Locale }) {
  const { t } = useTranslation();
  return (
    <li>
      <Link
        to="/admin/exercises/$exerciseId"
        params={{ exerciseId: e.id }}
        className="flex flex-col gap-0.5 rounded-xl px-3 py-2.5 hover:bg-surface"
        activeProps={{ className: 'bg-surface-sunken hover:bg-surface-sunken' }}
      >
        <span className="leading-snug">{exerciseName(e, locale)}</span>
        <span className="flex flex-wrap items-center gap-x-3 text-xs text-ink-muted">
          {e.slug}
          {e.missingLocales.length > 0 && (
            <span className="text-accent-ink">
              {t('adminUi.missing', { langs: e.missingLocales.join(', ') })}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

export function ExercisePlaceholder() {
  const { t } = useTranslation();
  return <p className="rounded-3xl bg-surface p-8 text-ink-muted">{t('adminUi.pickExercise')}</p>;
}

/** The form for `/admin/exercises/:id` (`new` = create). */
export function ExerciseEditPage({ exerciseId }: { exerciseId: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const list = useListAdminExercises();
  if (list.error) return <ErrorNote>{errorText(t, list.error)}</ErrorNote>;
  if (!list.data) return <Spinner />;
  const exercise = exerciseId === 'new' ? null : list.data.find((e) => e.id === exerciseId);
  if (exercise === undefined) return <ErrorNote>{t('errors.exercise_not_found')}</ErrorNote>;

  return (
    <ExerciseEditor
      key={exerciseId}
      exercise={exercise}
      onSaved={(saved) => {
        if (!exercise)
          void navigate({
            to: '/admin/exercises/$exerciseId',
            params: { exerciseId: saved.id },
            ignoreBlocker: true,
          });
      }}
      onDeleted={() => void navigate({ to: '/admin/exercises', ignoreBlocker: true })}
    />
  );
}
