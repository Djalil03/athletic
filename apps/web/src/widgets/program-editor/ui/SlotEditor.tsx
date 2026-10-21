import type { ProgramProgression } from '@athletic/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorsUnder, type SlotForm } from '@/entities/program';
import type { FieldErrors } from '@/shared/lib';
import { ChipSelect, Field, FieldError, SelectField, Tabs } from '@/shared/ui';
import { hasErrors, useFieldMessages } from '../lib/errors';
import { CyclePreview } from './CyclePreview';
import { ChevronDown, ChevronUp, Cross } from './icons';
import { RuleEditor } from './RuleEditor';
import type { ExerciseOption } from './types';

interface Props {
  index: number;
  value: SlotForm;
  onChange: (slot: SlotForm) => void;
  onRemove: () => void;
  onMove: (delta: -1 | 1) => void;
  isFirst: boolean;
  isLast: boolean;
  variants: string[];
  /** The programme's methods: the steps the athlete will pick from. */
  progression: ProgramProgression;
  /** The variants whose wave review covers this slot (main, no pause or tempo, first of its exercise). */
  reviewedIn: string[];
  shape: { blocks: number; weeksPerBlock: number };
  exercises: ExerciseOption[];
  /** Relative to the slot. */
  errors: FieldErrors;
}

/** One exercise of a session: what, its role and swaps, modifiers, and a rule per variant. */
export function SlotEditor({
  index,
  value: s,
  onChange,
  onRemove,
  onMove,
  isFirst,
  isLast,
  variants,
  progression,
  reviewedIn,
  shape,
  exercises,
  errors,
}: Props) {
  const { t } = useTranslation();
  const { msg } = useFieldMessages(errors);
  const [variant, setVariant] = useState(variants[0] ?? '');
  const shown = variants.includes(variant) ? variant : (variants[0] ?? '');
  const set = <K extends keyof SlotForm>(key: K, v: SlotForm[K]) => onChange({ ...s, [key]: v });
  const exercise = exercises.find((e) => e.id === s.exerciseId);
  const rule = s.rules[shown];
  const method = progression[shown];
  const reviews =
    reviewedIn.includes(shown) && method?.type === 'waveReview' ? method.increments : null;
  const iconButton =
    'grid size-9 place-items-center rounded-full text-ink-muted hover:bg-surface-sunken hover:text-ink disabled:opacity-30';

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-line p-4">
      <div className="flex items-start gap-2">
        <span className="font-numeral tabular-nums pt-9 text-sm text-ink-muted">{index + 1}</span>
        <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_11rem]">
          <SelectField
            label={t('programForm.exercise')}
            value={s.exerciseId}
            onChange={(e) =>
              onChange({
                ...s,
                exerciseId: e.target.value,
                alternativeIds: s.alternativeIds.filter((a) => a !== e.target.value),
              })
            }
            error={msg('exerciseId')}
          >
            <option value="" disabled>
              {t('programForm.chooseExercise')}
            </option>
            {exercises.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            label={t('programForm.role')}
            value={s.role}
            onChange={(e) => set('role', e.target.value as SlotForm['role'])}
          >
            <option value="main">{t('programForm.roleMain')}</option>
            <option value="accessory">{t('programForm.roleAccessory')}</option>
          </SelectField>
        </div>
        <div className="flex shrink-0 flex-col pt-6 sm:flex-row">
          <button
            type="button"
            aria-label={t('programForm.moveUp')}
            disabled={isFirst}
            onClick={() => onMove(-1)}
            className={iconButton}
          >
            <ChevronUp />
          </button>
          <button
            type="button"
            aria-label={t('programForm.moveDown')}
            disabled={isLast}
            onClick={() => onMove(1)}
            className={iconButton}
          >
            <ChevronDown />
          </button>
          <button
            type="button"
            aria-label={t('programForm.removeExercise')}
            onClick={onRemove}
            className={iconButton}
          >
            <Cross />
          </button>
        </div>
      </div>

      <details
        className="group rounded-xl bg-surface-sunken px-4 py-3"
        open={s.alternativeIds.length > 0}
      >
        <summary className="cursor-pointer text-sm text-ink-muted">
          {t('programForm.alternatives')}: {s.alternativeIds.length}
          <span className="ml-2 text-xs">{t('programForm.alternativesHint')}</span>
        </summary>
        <div className="pt-3">
          <ChipSelect
            label={t('programForm.alternatives')}
            groups={[
              {
                options: exercises
                  .filter((e) => e.id !== s.exerciseId)
                  .map((e) => ({ value: e.id, label: e.name })),
              },
            ]}
            value={s.alternativeIds}
            onChange={(v) => set('alternativeIds', v)}
            error={msg('alternativeIds')}
          />
        </div>
      </details>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field
          label={t('programForm.group')}
          hint={t('programForm.groupHint')}
          value={s.groupId}
          onChange={(e) => set('groupId', e.target.value)}
          error={msg('groupId')}
        />
        <Field
          label={t('programForm.pause')}
          type="number"
          inputMode="numeric"
          min={1}
          max={60}
          value={s.pause ? String(s.pause.seconds) : ''}
          onChange={(e) =>
            set(
              'pause',
              e.target.value === ''
                ? null
                : { seconds: Number(e.target.value), at: s.pause?.at ?? 'bottom' },
            )
          }
          error={msg('modifiers.pause.seconds')}
        />
        <Field
          label={t('programForm.pauseAt')}
          value={s.pause?.at ?? ''}
          disabled={!s.pause}
          onChange={(e) => s.pause && set('pause', { ...s.pause, at: e.target.value })}
        />
        <Field
          label={t('programForm.tempo')}
          hint={t('programForm.tempoHint')}
          value={s.tempo}
          onChange={(e) => set('tempo', e.target.value)}
          error={msg('modifiers.tempo')}
        />
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h5 className="text-sm font-semibold">{t('programForm.rule')}</h5>
          {variants.length > 1 && (
            <Tabs
              label={t('programForm.ruleFor')}
              value={shown}
              onChange={setVariant}
              items={variants.map((v) => ({
                value: v,
                label: t(`programs.variant.${v}`, { defaultValue: v }),
                mark: hasErrors(errors, `rules.${v}`) ? 'error' : undefined,
                markLabel: t('adminUi.fixErrors'),
              }))}
            />
          )}
        </div>
        <FieldError>{msg(`rules.${shown}`)}</FieldError>
        {rule && (
          <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
            <RuleEditor
              rule={rule}
              onChange={(r) => set('rules', { ...s.rules, [shown]: r })}
              errors={errorsUnder(errors, `rules.${shown}`)}
            />
            <CyclePreview rule={rule} shape={shape} exercise={exercise} reviews={reviews} />
          </div>
        )}
      </div>
    </article>
  );
}
