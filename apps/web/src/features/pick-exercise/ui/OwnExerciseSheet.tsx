import type { Equipment, Muscle } from '@athletic/core';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useVocabulary } from '@/entities/exercise';
import {
  getGetExerciseQueryKey,
  getListExercisesQueryKey,
  useCreateOwnExercise,
  useUpdateOwnExercise,
  type ExerciseCardDto,
} from '@/shared/api';
import { errorText, fieldErrorsOf, type FieldErrors } from '@/shared/lib';
import { Button, ErrorNote, Sheet, TextField, Toggle } from '@/shared/ui';
import { toggle } from '../model/filters';
import { ToggleChip } from './FilterChip';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** A new one starts from the search text; an existing one is edited. */
  initial: { name: string } | { card: ExerciseCardDto };
  onSaved: (card: ExerciseCardDto) => void;
}

/**
 * «Своё упражнение» (task 028, SPEC exercise-catalog 8): a name, one primary muscle, the rest if
 * the athlete wants. Seen only by them; works in the notebook like any other.
 */
export function OwnExerciseSheet({ open, onOpenChange, initial, onSaved }: Props) {
  const { t } = useTranslation();
  const editing = 'card' in initial;
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('own.title')}
      closeLabel={t('week.close')}
      size="full"
    >
      {open && (
        <OwnExerciseForm
          initial={initial}
          submitLabel={editing ? t('own.save') : t('own.create')}
          onSaved={onSaved}
        />
      )}
    </Sheet>
  );
}

function OwnExerciseForm({
  initial,
  submitLabel,
  onSaved,
}: {
  initial: Props['initial'];
  submitLabel: string;
  onSaved: Props['onSaved'];
}) {
  const { t } = useTranslation();
  const vocab = useVocabulary();
  const qc = useQueryClient();
  const card = 'card' in initial ? initial.card : null;
  const [name, setName] = useState(card?.name ?? ('name' in initial ? initial.name : ''));
  const [primary, setPrimary] = useState<Muscle | null>(
    (card?.primaryMuscles[0] as Muscle | undefined) ?? null,
  );
  const [secondary, setSecondary] = useState<Muscle[]>((card?.secondaryMuscles ?? []) as Muscle[]);
  const [equipment, setEquipment] = useState<Equipment[]>((card?.equipment ?? []) as Equipment[]);
  const [bodyweight, setBodyweight] = useState(card?.bodyweightLoaded ?? false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const create = useCreateOwnExercise();
  const update = useUpdateOwnExercise();
  const saving = create.isPending || update.isPending;
  const failed = create.error ?? update.error;
  const msg = (path: string) => (errors[path] ? t(`fieldErrors.${errors[path]}`) : undefined);

  const submit = async () => {
    if (!primary) {
      setErrors({ primaryMuscle: 'required' });
      return;
    }
    const data = {
      name,
      primaryMuscle: primary,
      secondaryMuscles: secondary.filter((m) => m !== primary),
      equipment,
      bodyweightLoaded: bodyweight,
    };
    try {
      const saved = card
        ? await update.mutateAsync({ id: card.id, data })
        : await create.mutateAsync({ data });
      qc.setQueryData(getGetExerciseQueryKey(saved.id), saved);
      void qc.invalidateQueries({ queryKey: getListExercisesQueryKey() });
      onSaved(saved);
    } catch (error) {
      setErrors(fieldErrorsOf(error) ?? {});
    }
  };

  return (
    <form
      className="flex flex-col gap-5 px-1 pt-1"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <TextField
        label={t('own.name')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={msg('name')}
        maxLength={120}
        required
        autoComplete="off"
      />

      <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
        <legend className="label mb-1 text-ink">{t('own.primary')}</legend>
        {vocab.muscleGroups.map((g) => (
          <div key={g.value} className="flex flex-col gap-1.5" role="group" aria-label={g.label}>
            {g.muscles.length > 1 && (
              <span aria-hidden className="caption text-ink-muted">
                {g.label}
              </span>
            )}
            <div className="flex flex-wrap gap-2">
              {g.muscles.map((m) => (
                <ToggleChip
                  key={m.value}
                  pressed={primary === m.value}
                  onClick={() => {
                    setPrimary(m.value);
                    setErrors({});
                  }}
                >
                  {m.label}
                </ToggleChip>
              ))}
            </div>
          </div>
        ))}
        {msg('primaryMuscle') && (
          <p className="body-sm m-0 text-danger" role="alert">
            {msg('primaryMuscle')}
          </p>
        )}
      </fieldset>

      <details className="rounded-lg bg-surface-sunken px-4 py-3">
        <summary className="label cursor-pointer text-ink">{t('own.more')}</summary>
        <div className="flex flex-col gap-4 pt-3">
          <div className="flex flex-col gap-2" role="group" aria-label={t('own.secondary')}>
            <span className="caption text-ink-muted">{t('own.secondary')}</span>
            <div className="flex flex-wrap gap-2">
              {vocab.muscles
                .filter((m) => m.value !== primary)
                .map((m) => (
                  <ToggleChip
                    key={m.value}
                    pressed={secondary.includes(m.value)}
                    onClick={() => setSecondary((s) => toggle(s, m.value))}
                  >
                    {m.label}
                  </ToggleChip>
                ))}
            </div>
          </div>
          <div className="flex flex-col gap-2" role="group" aria-label={t('own.equipment')}>
            <span className="caption text-ink-muted">{t('own.equipment')}</span>
            <div className="flex flex-wrap gap-2">
              {vocab.equipment.map((o) => (
                <ToggleChip
                  key={o.value}
                  pressed={equipment.includes(o.value)}
                  onClick={() => setEquipment((e) => toggle(e, o.value))}
                >
                  {o.label}
                </ToggleChip>
              ))}
            </div>
          </div>
        </div>
      </details>

      <Toggle
        label={t('own.bodyweight')}
        hint={t('own.bodyweightHint')}
        checked={bodyweight}
        onChange={setBodyweight}
      />

      {failed && Object.keys(errors).length === 0 ? (
        <ErrorNote>{errorText(t, failed)}</ErrorNote>
      ) : null}
      <Button
        type="submit"
        variant="primary"
        size="lg"
        block
        loading={saving}
        loadingText={t('today.saving')}
      >
        {submitLabel}
      </Button>
    </form>
  );
}
