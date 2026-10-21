import type { ProgressionMethod } from '@athletic/core';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { defaultMethod, PROGRESSION_TYPES, type ProgressionType } from '@/entities/program';
import { currentLocale } from '@/shared/i18n';
import { cn, formatKg, parseDecimal, type FieldErrors } from '@/shared/lib';
import { Button, FieldError, SelectField } from '@/shared/ui';
import { useFieldMessages } from '../lib/errors';
import { Cross } from './icons';

/** The add field's range; whether a step is a multiple of 1,25 is the API's check. */
const MIN = 1.25;
const MAX = 20;
const STEP = 1.25;

const LABEL: Record<ProgressionType, string> = {
  waveReview: 'programForm.progressionWaveReview',
  none: 'programForm.progressionNone',
};

interface Props {
  value: ProgressionMethod | undefined;
  onChange: (method: ProgressionMethod) => void;
  /** Relative to `progression.<variant>`: '' for the method, `increments.0` for a step. */
  errors: FieldErrors;
}

/**
 * How one variant's 1RM grows: the wave review (the athlete picks one of the steps after each
 * block) or no increases. The steps are chips with a remove button and a field to add one.
 */
export function ProgressionField({ value, onChange, errors }: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const { msg } = useFieldMessages(errors);
  const [draft, setDraft] = useState('');
  const inputId = useId();
  const method = value ?? defaultMethod('none');
  const increments = method.type === 'waveReview' ? method.increments : [];
  const typed = parseDecimal(draft);
  const canAdd = draft.trim() !== '' && Number.isFinite(typed) && typed >= MIN && typed <= MAX;
  // The list's own error, else the first step's (the API checks each step).
  const stepError = increments.map((_, i) => msg(`increments.${String(i)}`));
  const listError = msg('increments') ?? stepError.find(Boolean);

  const setIncrements = (next: number[]) =>
    onChange({ type: 'waveReview', increments: [...new Set(next)].sort((a, b) => a - b) });
  const add = () => {
    if (!canAdd) return;
    setIncrements([...increments, typed]);
    setDraft('');
  };

  return (
    <div className="flex flex-col gap-3">
      <SelectField
        label={t('programForm.progression')}
        value={method.type}
        onChange={(e) => onChange(defaultMethod(e.target.value as ProgressionType))}
        error={msg('')}
      >
        {PROGRESSION_TYPES.map((type) => (
          <option key={type} value={type}>
            {t(LABEL[type])}
          </option>
        ))}
      </SelectField>

      {method.type === 'waveReview' && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm text-ink-muted">{t('programForm.increments')}</legend>
          <div className="flex flex-wrap items-center gap-2">
            {increments.map((kg, i) => (
              <span
                key={kg}
                className={cn(
                  'font-numeral tabular-nums inline-flex h-10 items-center gap-1 rounded-pill bg-surface-sunken pr-1 pl-3 text-sm text-ink',
                  stepError[i] && 'shadow-[inset_0_0_0_1.5px_var(--danger)]',
                )}
              >
                {formatKg(kg, locale)}
                <button
                  type="button"
                  aria-label={t('programForm.removeIncrement', { kg: formatKg(kg, locale) })}
                  onClick={() => setIncrements(increments.filter((x) => x !== kg))}
                  className="grid size-8 cursor-pointer place-items-center rounded-pill text-ink-muted hover:text-ink"
                >
                  <Cross />
                </button>
              </span>
            ))}
            <span className="flex items-center gap-2">
              <label htmlFor={inputId} className="sr-only">
                {t('programForm.incrementNew')}
              </label>
              <input
                id={inputId}
                type="number"
                inputMode="decimal"
                min={MIN}
                max={MAX}
                step={STEP}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    add();
                  }
                }}
                // A step's error is on its chip; the field only for the list's (no steps left).
                aria-invalid={msg('increments') ? true : undefined}
                className="font-numeral tabular-nums h-10 w-20 rounded-xl border border-line bg-surface px-2 text-center text-sm text-ink focus:border-ink focus:outline-none aria-[invalid=true]:border-danger"
              />
              <Button type="button" variant="secondary" onClick={add} disabled={!canAdd}>
                {t('programForm.addIncrement')}
              </Button>
            </span>
          </div>
          <FieldError>{listError}</FieldError>
        </fieldset>
      )}
    </div>
  );
}
