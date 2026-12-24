import { Link, Outlet, useNavigate, useParams } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { exerciseName } from '@/entities/exercise';
import {
  emptyProgram,
  programFormOf,
  validateProgramForm,
  type ProgramForm,
} from '@/entities/program';
import { ProgramActions } from './ProgramActions';
import {
  useGetAdminProgram,
  useListAdminExercises,
  useListAdminPrograms,
  type AdminProgramDto,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, pickText, textOf, type FieldErrors } from '@/shared/lib';
import { Badge, Button, ErrorNote, Spinner, UnsavedChangesGuard } from '@/shared/ui';
import { ProgramEditor, type ExerciseOption } from '@/widgets/program-editor';

/** Author and base programmes: list on the left, the template editor on the right. */
export function AdminProgramsPage() {
  const { t } = useTranslation();
  const locale = currentLocale();
  const list = useListAdminPrograms();
  const { programId } = useParams({ strict: false });

  if (list.error) return <ErrorNote>{errorText(t, list.error)}</ErrorNote>;
  if (!list.data) return <Spinner />;

  return (
    <div className="grid gap-6 md:grid-cols-[18rem_minmax(0,1fr)]">
      <aside className={`flex-col gap-3 ${programId ? 'hidden md:flex' : 'flex'}`}>
        <Button asChild variant="primary" block>
          <Link to="/admin/programs/$programId" params={{ programId: 'new' }}>
            {t('adminUi.newProgram')}
          </Link>
        </Button>
        <ul className="flex flex-col gap-1">
          {list.data.map((p) => (
            <li key={p.id}>
              <Link
                to="/admin/programs/$programId"
                params={{ programId: p.id }}
                className="flex flex-col gap-0.5 rounded-xl px-3 py-2.5 hover:bg-surface"
                activeProps={{ className: 'bg-surface-sunken hover:bg-surface-sunken' }}
              >
                <span className="flex items-center justify-between gap-2">
                  {pickText(textOf(p.translations, 'name'), locale) || p.slug}
                  {!p.published && <Badge>{t('adminUi.draft')}</Badge>}
                </span>
                <span className="flex flex-wrap gap-x-3 text-xs text-ink-muted">
                  {t(`programs.tier.${p.tier}`)} · {p.slug}
                  {p.activeUsers > 0 && (
                    <span>{t('adminUi.activeUsers', { n: p.activeUsers })}</span>
                  )}
                  {p.missingLocales.length > 0 && (
                    <span className="text-accent-ink">
                      {t('adminUi.missing', { langs: p.missingLocales.join(', ') })}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </aside>
      <section
        className={programId ? 'flex min-w-0 flex-col gap-4' : 'hidden min-w-0 md:flex md:flex-col'}
      >
        {programId && (
          <Link to="/admin/programs" className="text-sm text-ink-muted hover:text-ink md:hidden">
            {t('adminUi.backToList')}
          </Link>
        )}
        <Outlet />
      </section>
    </div>
  );
}

export function ProgramPlaceholder() {
  const { t } = useTranslation();
  return <p className="rounded-3xl bg-surface p-8 text-ink-muted">{t('adminUi.pickProgram')}</p>;
}

/** The template editor for `/admin/programs/:id` (`new` = create). */
export function ProgramEditPage({ programId }: { programId: string }) {
  const { t } = useTranslation();
  const isNew = programId === 'new';
  const program = useGetAdminProgram(programId, { query: { enabled: !isNew } });
  const exercises = useListAdminExercises();
  const error = program.error ?? exercises.error;

  if (error) return <ErrorNote>{errorText(t, error)}</ErrorNote>;
  if ((!isNew && !program.data) || !exercises.data) return <Spinner />;
  return (
    <ProgramEditSession
      key={program.data ? `${program.data.id}` : 'new'}
      program={isNew ? null : (program.data ?? null)}
      exercises={exercises.data}
    />
  );
}

function ProgramEditSession({
  program,
  exercises,
}: {
  program: AdminProgramDto | null;
  exercises: {
    id: string;
    slug: string;
    translations: { locale: string; name: string }[];
    bodyweightLoaded: boolean;
    repTolerance: number;
  }[];
}) {
  const navigate = useNavigate();
  const locale = currentLocale();
  const [baseline, setBaseline] = useState<ProgramForm>(() =>
    program ? programFormOf(program) : emptyProgram(),
  );
  const [form, setForm] = useState(baseline);
  const [errors, setErrors] = useState<FieldErrors>({});
  // Counts failed saves: the editor goes to the first wrong field each time (task 063).
  const [failures, setFailures] = useState(0);
  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);
  const options = useMemo<ExerciseOption[]>(
    () =>
      exercises
        .map((e) => ({
          id: e.id,
          name: exerciseName(e, locale),
          bodyweightLoaded: e.bodyweightLoaded,
          repTolerance: e.repTolerance,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, locale)),
    [exercises, locale],
  );

  return (
    <div className="flex flex-col gap-6">
      <UnsavedChangesGuard when={dirty} />
      <ProgramEditor
        value={form}
        onChange={(next) => {
          setForm(next);
          // Once errors are shown they follow the edits; server-only ones go away on change.
          setErrors((e) => (Object.keys(e).length ? validateProgramForm(next) : e));
        }}
        errors={errors}
        exercises={options}
        focusErrorToken={failures}
      />
      <ProgramActions
        program={program}
        form={form}
        dirty={dirty}
        hasErrors={Object.keys(errors).length > 0}
        onErrors={setErrors}
        onFailed={() => setFailures((n) => n + 1)}
        onSaved={(saved) => {
          const next = programFormOf(saved);
          setBaseline(next);
          setForm(next);
          if (!program)
            void navigate({
              to: '/admin/programs/$programId',
              params: { programId: saved.id },
              ignoreBlocker: true,
            });
        }}
        onDeleted={() => void navigate({ to: '/admin/programs', ignoreBlocker: true })}
      />
    </div>
  );
}
