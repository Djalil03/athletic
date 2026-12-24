import { LOCALES, REP_TOLERANCE_RANGE, workingLoad, type Locale } from '@athletic/core';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  createExerciseInputOf,
  emptyExercise,
  exerciseFormOf,
  exerciseInputOf,
  useVocabulary,
  type ExerciseForm,
} from '@/entities/exercise';
import {
  getListAdminExercisesQueryKey,
  listAdminExercises,
  useCreateExercise,
  useDeleteExercise,
  useReplaceExercise,
  type AdminExerciseDto,
  type ExerciseUsageDto,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import {
  errorDetails,
  errorText,
  fieldErrorsOf,
  formatKg,
  isChangedMeanwhile,
  type FieldErrors,
} from '@/shared/lib';
import {
  Button,
  ChipSelect,
  ErrorNote,
  Field,
  Select,
  toast,
  Toggle,
  TranslatedField,
  UnsavedChangesGuard,
  ChangedMeanwhileSheet,
} from '@/shared/ui';

/** The "not set" item of the level / mechanic / force lists. */
const NOT_SET = 'none';

interface Props {
  /** null = a new exercise. */
  exercise: AdminExerciseDto | null;
  onSaved: (exercise: AdminExerciseDto) => void;
  onDeleted: () => void;
}

/** Create or edit a shared exercise; texts in ru / kk / en. Saved with the button, not on the fly. */
export function ExerciseEditor({ exercise, onSaved, onDeleted }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const vocab = useVocabulary();
  const [baseline, setBaseline] = useState<ExerciseForm>(() =>
    exercise ? exerciseFormOf(exercise) : emptyExercise(),
  );
  const [form, setForm] = useState(baseline);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  // The version the form was opened with; the server refuses a save over a newer one (task 063).
  const [version, setVersion] = useState(exercise?.updatedAt);
  const [conflict, setConflict] = useState(false);
  const create = useCreateExercise();
  const replace = useReplaceExercise();
  const remove = useDeleteExercise();
  const saving = create.isPending || replace.isPending;
  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);

  const set = <K extends keyof ExerciseForm>(key: K, value: ExerciseForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => (Object.keys(e).length ? {} : e));
  };
  const msg = (path: string) => (errors[path] ? t(`fieldErrors.${errors[path]}`) : undefined);
  const perLocale = (field: string) =>
    Object.fromEntries(LOCALES.map((l) => [l, msg(`${field}.${l}`)])) as Partial<
      Record<Locale, string>
    >;

  const save = async (expected = version) => {
    try {
      const saved = exercise
        ? await replace.mutateAsync({
            id: exercise.id,
            data: { ...exerciseInputOf(form), expectedUpdatedAt: expected },
          })
        : await create.mutateAsync({ data: createExerciseInputOf(form) });
      const next = exerciseFormOf(saved);
      setBaseline(next);
      setForm(next);
      setVersion(saved.updatedAt);
      setConflict(false);
      await qc.invalidateQueries({ queryKey: getListAdminExercisesQueryKey() });
      toast(t('adminUi.saved'));
      onSaved(saved);
    } catch (error) {
      if (isChangedMeanwhile(error)) setConflict(true);
      else setErrors(fieldErrorsOf(error) ?? {});
    }
  };

  /** What is saved now (the list is the only read the admin API has for one exercise). */
  const latest = async () =>
    exercise ? (await listAdminExercises()).find((e) => e.id === exercise.id) : undefined;
  const openNew = async () => {
    const fresh = await latest().catch(() => undefined);
    if (!fresh) return;
    const next = exerciseFormOf(fresh);
    setBaseline(next);
    setForm(next);
    setVersion(fresh.updatedAt);
    setErrors({});
    setConflict(false);
    await qc.invalidateQueries({ queryKey: getListAdminExercisesQueryKey() });
  };
  const overwrite = async () => {
    const fresh = await latest().catch(() => undefined);
    if (fresh) await save(fresh.updatedAt);
  };

  const destroy = async () => {
    if (!exercise) return;
    try {
      await remove.mutateAsync({ id: exercise.id });
      await qc.invalidateQueries({ queryKey: getListAdminExercisesQueryKey() });
      toast(t('adminUi.deleted'));
      onDeleted();
    } catch {
      setConfirmDelete(false);
    }
  };

  const [min, max] = REP_TOLERANCE_RANGE;
  const sample = workingLoad({
    oneRepMax: 100,
    reps: 10,
    sets: 5,
    exercise: { bodyweightLoaded: false, repTolerance: form.repTolerance },
  }).totalLoad;
  const inUse = errorDetails<ExerciseUsageDto>(remove.error, 'exercise_in_use');
  const saveError = create.error ?? replace.error;

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <UnsavedChangesGuard when={dirty} />
      <ChangedMeanwhileSheet
        open={conflict}
        onOpenChange={setConflict}
        onOpenNew={() => void openNew()}
        onOverwrite={() => void overwrite()}
        busy={replace.isPending}
      />

      {exercise ? (
        <header className="flex flex-col gap-1">
          <h2 className="title">{form.name.ru || exercise.slug}</h2>
          <p className="text-sm text-ink-muted">{exercise.slug}</p>
        </header>
      ) : (
        <Field
          label={t('exerciseForm.slug')}
          hint={t('exerciseForm.slugHint')}
          value={form.slug}
          onChange={(e) => set('slug', e.target.value)}
          error={msg('slug')}
          autoComplete="off"
          spellCheck={false}
          required
        />
      )}

      <TranslatedField
        label={t('exerciseForm.name')}
        value={form.name}
        onChange={(v) => set('name', v)}
        errors={perLocale('name')}
        maxLength={120}
      />
      <TranslatedField
        label={t('exerciseForm.technique')}
        value={form.technique}
        onChange={(v) => set('technique', v)}
        errors={perLocale('technique')}
        multiline
      />

      <ChipSelect
        label={t('exerciseForm.primaryMuscles')}
        groups={[{ options: vocab.muscles }]}
        value={form.primaryMuscles}
        onChange={(v) => set('primaryMuscles', v)}
        error={msg('primaryMuscles')}
      />
      <ChipSelect
        label={t('exerciseForm.secondaryMuscles')}
        groups={[{ options: vocab.muscles }]}
        value={form.secondaryMuscles}
        onChange={(v) => set('secondaryMuscles', v)}
        error={msg('secondaryMuscles')}
      />
      <ChipSelect
        label={t('exerciseForm.movements')}
        groups={vocab.movements}
        value={form.movements}
        onChange={(v) => set('movements', v)}
        error={msg('movements')}
      />
      <ChipSelect
        label={t('exerciseForm.equipment')}
        groups={[{ options: vocab.equipment }]}
        value={form.equipment}
        onChange={(v) => set('equipment', v)}
        error={msg('equipment')}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label={t('exerciseForm.category')}
          value={form.category}
          onChange={(v) => set('category', v)}
          options={vocab.categories}
          error={msg('category')}
        />
        <Select
          label={t('exerciseForm.level')}
          value={form.level ?? NOT_SET}
          onChange={(v) => set('level', v === NOT_SET ? null : v)}
          options={[{ value: NOT_SET, label: t('exerciseForm.notSet') }, ...vocab.levels]}
          error={msg('level')}
        />
        <Select
          label={t('exerciseForm.mechanic')}
          value={form.mechanic ?? NOT_SET}
          onChange={(v) => set('mechanic', v === NOT_SET ? null : v)}
          options={[{ value: NOT_SET, label: t('exerciseForm.notSet') }, ...vocab.mechanics]}
          error={msg('mechanic')}
        />
        <Select
          label={t('exerciseForm.force')}
          value={form.force ?? NOT_SET}
          onChange={(v) => set('force', v === NOT_SET ? null : v)}
          options={[{ value: NOT_SET, label: t('exerciseForm.notSet') }, ...vocab.forces]}
          error={msg('force')}
        />
      </div>

      <Toggle
        label={t('exerciseForm.bodyweightLoaded')}
        hint={t('exerciseForm.bodyweightLoadedHint')}
        checked={form.bodyweightLoaded}
        onChange={(v) => set('bodyweightLoaded', v)}
      />

      <div className="grid gap-3 sm:grid-cols-[12rem_1fr] sm:items-start">
        <Field
          label={t('exerciseForm.repTolerance')}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={0.01}
          value={String(form.repTolerance)}
          onChange={(e) => set('repTolerance', Number(e.target.value))}
          error={msg('repTolerance')}
        />
        <p className="text-sm text-ink-muted sm:pt-9">
          {t('exerciseForm.repToleranceHint', { kg: formatKg(sample, currentLocale()) })}
        </p>
      </div>

      <Toggle
        label={t('exerciseForm.hidden')}
        hint={t('exerciseForm.hiddenHint')}
        checked={form.hidden}
        onChange={(v) => set('hidden', v)}
      />

      {inUse && (
        <div className="flex flex-col items-start gap-3">
          <ErrorNote>
            {inUse.programs.length > 0
              ? t('exerciseForm.inUsePrograms', {
                  list: inUse.programs.map((p) => `«${p.name}»`).join(', '),
                })
              : t('exerciseForm.inUseSets', { n: inUse.loggedSets })}
          </ErrorNote>
          {/* Someone's history points at it: out of the search instead (SPEC exercise-catalog 10). */}
          {!form.hidden && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                remove.reset();
                set('hidden', true);
              }}
            >
              {t('exerciseForm.hide')}
            </Button>
          )}
        </div>
      )}
      {saveError && !Object.keys(errors).length ? (
        <ErrorNote>{errorText(t, saveError)}</ErrorNote>
      ) : null}
      {Object.keys(errors).length > 0 && <ErrorNote>{t('adminUi.fixErrors')}</ErrorNote>}

      <div className="sticky bottom-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-glass shadow-lg p-3 [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)]">
        {exercise &&
          (confirmDelete ? (
            <span className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setConfirmDelete(false)}>
                {t('adminUi.cancel')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="text-danger"
                disabled={remove.isPending}
                onClick={destroy}
              >
                {t('adminUi.confirmDelete')}
              </Button>
            </span>
          ) : (
            <Button type="button" variant="secondary" onClick={() => setConfirmDelete(true)}>
              {t('adminUi.delete')}
            </Button>
          ))}
        <Button
          variant="primary"
          type="submit"
          disabled={saving || (!dirty && exercise !== null)}
          className="ml-auto"
        >
          {saving ? t('adminUi.saving') : t('adminUi.save')}
        </Button>
      </div>
    </form>
  );
}
