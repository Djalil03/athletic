import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { programInputOf, validateProgramForm, type ProgramForm } from '@/entities/program';
import {
  getGetAdminProgramQueryKey,
  getListAdminProgramsQueryKey,
  useCreateProgram,
  useDeleteProgram,
  useReplaceProgram,
  useSetProgramPublished,
  type AdminProgramDto,
  getAdminProgram,
  type ProgramUsageDto,
} from '@/shared/api';
import {
  errorDetails,
  errorText,
  fieldErrorsOf,
  isChangedMeanwhile,
  type FieldErrors,
} from '@/shared/lib';
import { Button, ChangedMeanwhileSheet, ErrorNote, toast } from '@/shared/ui';

interface Props {
  /** null = a new programme. */
  program: AdminProgramDto | null;
  form: ProgramForm;
  dirty: boolean;
  /** Errors found before sending or returned by the API; [] clears them. */
  onErrors: (errors: FieldErrors) => void;
  hasErrors: boolean;
  onSaved: (program: AdminProgramDto) => void;
  onDeleted: () => void;
  /** A failed save or publication: the editor scrolls to the first wrong field (task 063). */
  onFailed?: () => void;
}

/**
 * Save (rules checked with core first, then by the API) and delete. A programme people run gets
 * the warning that the edit reaches them from their next session.
 */
export function ProgramActions({
  program,
  form,
  dirty,
  onErrors,
  hasErrors,
  onSaved,
  onDeleted,
  onFailed,
}: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const create = useCreateProgram();
  const replace = useReplaceProgram();
  const remove = useDeleteProgram();
  const publication = useSetProgramPublished();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [conflict, setConflict] = useState(false);
  const saving = create.isPending || replace.isPending;

  const save = async (over?: AdminProgramDto) => {
    const local = validateProgramForm(form);
    if (Object.keys(local).length) {
      onErrors(local);
      onFailed?.();
      return;
    }
    try {
      // The form is checked against the version it was opened with (task 063).
      const data = { ...programInputOf(form), expectedUpdatedAt: (over ?? program)?.updatedAt };
      const saved = program
        ? await replace.mutateAsync({ id: program.id, data })
        : await create.mutateAsync({ data });
      setConflict(false);
      onErrors({});
      qc.setQueryData(getGetAdminProgramQueryKey(saved.id), saved);
      await qc.invalidateQueries({ queryKey: getListAdminProgramsQueryKey() });
      toast(t('adminUi.saved'));
      onSaved(saved);
    } catch (error) {
      if (isChangedMeanwhile(error)) {
        setConflict(true);
        return;
      }
      onErrors(fieldErrorsOf(error) ?? {});
      onFailed?.();
    }
  };

  /** What is saved now: to open it, or to write over it knowingly. */
  const latest = () => (program ? getAdminProgram(program.id) : Promise.resolve(null));
  const openNew = async () => {
    const fresh = await latest().catch(() => null);
    if (!fresh) return;
    qc.setQueryData(getGetAdminProgramQueryKey(fresh.id), fresh);
    setConflict(false);
    onErrors({});
    onSaved(fresh);
  };
  const overwrite = async () => {
    const fresh = await latest().catch(() => null);
    if (fresh) await save(fresh);
  };

  const destroy = async () => {
    if (!program) return;
    try {
      await remove.mutateAsync({ id: program.id });
      await qc.invalidateQueries({ queryKey: getListAdminProgramsQueryKey() });
      toast(t('adminUi.deleted'));
      onDeleted();
    } catch {
      setConfirmDelete(false);
    }
  };

  /** «Опубликовать» / «Снять»: what is missing for the pick comes back as field errors. */
  const setPublished = async (published: boolean) => {
    if (!program) return;
    try {
      const saved = await publication.mutateAsync({ id: program.id, data: { published } });
      onErrors({});
      qc.setQueryData(getGetAdminProgramQueryKey(saved.id), saved);
      await qc.invalidateQueries({ queryKey: getListAdminProgramsQueryKey() });
      toast(t(published ? 'adminUi.publishedToast' : 'adminUi.unpublishedToast'));
      onSaved(saved);
    } catch (error) {
      onErrors(fieldErrorsOf(error) ?? {});
      onFailed?.();
    }
  };

  const inUse = errorDetails<ProgramUsageDto>(remove.error, 'program_in_use');
  const saveError = create.error ?? replace.error;

  return (
    <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-2xl bg-glass shadow-lg p-3 [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)]">
      {program && program.activeUsers > 0 && dirty && (
        <p className="text-sm text-accent-ink">
          {t('adminUi.activeWarning', { n: program.activeUsers })}
        </p>
      )}
      {hasErrors && <ErrorNote>{t('adminUi.fixErrors')}</ErrorNote>}
      {saveError && !hasErrors ? <ErrorNote>{errorText(t, saveError)}</ErrorNote> : null}
      {inUse && (
        <ErrorNote>
          {errorText(t, remove.error)} · {t('adminUi.activeUsers', { n: inUse.activeUsers })}
        </ErrorNote>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {program &&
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
        {program && (
          <Button
            type="button"
            variant="secondary"
            // Saved first: what is published is what the server has.
            disabled={dirty || publication.isPending}
            onClick={() => void setPublished(!program.published)}
          >
            {program.published ? t('adminUi.unpublishProgram') : t('adminUi.publishProgram')}
          </Button>
        )}
        <Button
          variant="primary"
          type="button"
          onClick={() => void save()}
          disabled={saving || (!dirty && program !== null)}
          className="ml-auto"
        >
          {saving ? t('adminUi.saving') : t('adminUi.save')}
        </Button>
      </div>
      <ChangedMeanwhileSheet
        open={conflict}
        onOpenChange={setConflict}
        onOpenNew={() => void openNew()}
        onOverwrite={() => void overwrite()}
        busy={replace.isPending}
      />
    </div>
  );
}
