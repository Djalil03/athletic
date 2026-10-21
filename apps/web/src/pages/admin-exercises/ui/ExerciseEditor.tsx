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
  useCreateExercise,
  useDeleteExercise,
  useReplaceExercise,
  type AdminExerciseDto,
  type ExerciseUsageDto,
} from '@/shared/api';
import { errorDetails, errorText, fieldErrorsOf, kg, type FieldErrors } from '@/shared/lib';
import {
  LegacyButton,
  ChipSelect,
  ErrorNote,
  Field,
  toast,
  Toggle,
  TranslatedField,
  UnsavedChangesGuard,
} from '@/shared/ui';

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

  const save = async () => {
    try {
      const saved = exercise
        ? await replace.mutateAsync({ id: exercise.id, data: exerciseInputOf(form) })
        : await create.mutateAsync({ data: createExerciseInputOf(form) });
      const next = exerciseFormOf(saved);
      setBaseline(next);
      setForm(next);
      await qc.invalidateQueries({ queryKey: getListAdminExercisesQueryKey() });
      toast(t('adminUi.saved'));
      onSaved(saved);
    } catch (error) {
      setErrors(fieldErrorsOf(error) ?? {});
    }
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
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <UnsavedChangesGuard when={dirty} />

      {exercise ? (
        <header className="flex flex-col gap-1">
          <h2 className="font-display text-2xl font-bold">{form.name.ru || exercise.slug}</h2>
          <p className="text-sm text-dust">{exercise.slug}</p>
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
        <p className="text-sm text-dust sm:pt-9">
          {t('exerciseForm.repToleranceHint', { kg: kg(sample) })}
        </p>
      </div>

      {inUse && (
        <ErrorNote>
          {inUse.programs.length > 0
            ? t('exerciseForm.inUsePrograms', {
                list: inUse.programs.map((p) => `«${p.name}»`).join(', '),
              })
            : t('exerciseForm.inUseSets', { n: inUse.loggedSets })}
        </ErrorNote>
      )}
      {saveError && !Object.keys(errors).length ? (
        <ErrorNote>{errorText(t, saveError)}</ErrorNote>
      ) : null}
      {Object.keys(errors).length > 0 && <ErrorNote>{t('adminUi.fixErrors')}</ErrorNote>}

      <div className="sticky bottom-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-mat-raised/95 p-3 backdrop-blur">
        {exercise &&
          (confirmDelete ? (
            <span className="flex gap-2">
              <LegacyButton type="button" variant="quiet" onClick={() => setConfirmDelete(false)}>
                {t('adminUi.cancel')}
              </LegacyButton>
              <LegacyButton
                type="button"
                variant="quiet"
                className="!border-plate-red !text-plate-red"
                disabled={remove.isPending}
                onClick={destroy}
              >
                {t('adminUi.confirmDelete')}
              </LegacyButton>
            </span>
          ) : (
            <LegacyButton type="button" variant="quiet" onClick={() => setConfirmDelete(true)}>
              {t('adminUi.delete')}
            </LegacyButton>
          ))}
        <LegacyButton
          type="submit"
          disabled={saving || (!dirty && exercise !== null)}
          className="ml-auto"
        >
          {saving ? t('adminUi.saving') : t('adminUi.save')}
        </LegacyButton>
      </div>
    </form>
  );
}
