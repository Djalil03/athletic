import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { errorsUnder, withVariants, type ProgramForm } from '@/entities/program';
import type { FieldErrors } from '@/shared/lib';
import { Button, Field, FieldError, SelectField, TranslatedField } from '@/shared/ui';
import { useFieldMessages } from '../lib/errors';
import { ProgressionField } from './ProgressionField';

interface Props {
  value: ProgramForm;
  onChange: (value: ProgramForm) => void;
  errors: FieldErrors;
}

/** Slug, tier, sport, variants with their progression method, cycle length, name and description. */
export function HeaderFields({ value: f, onChange, errors }: Props) {
  const { t } = useTranslation();
  const { msg, perLocale } = useFieldMessages(errors);
  const set = <K extends keyof ProgramForm>(key: K, v: ProgramForm[K]) =>
    onChange({ ...f, [key]: v });
  const variants = f.variants.map((name) => ({ name, from: name }));

  return (
    <section className="flex flex-col gap-5 rounded-3xl bg-surface p-5 sm:p-6">
      <h3 className="heading">{t('programForm.header')}</h3>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field
          label={t('programForm.slug')}
          hint={t('programForm.slugHint')}
          value={f.slug}
          onChange={(e) => set('slug', e.target.value)}
          error={msg('slug')}
          spellCheck={false}
          autoComplete="off"
        />
        <SelectField
          label={t('programForm.tier')}
          value={f.tier}
          onChange={(e) => set('tier', e.target.value as ProgramForm['tier'])}
          error={msg('tier')}
        >
          <option value="author">{t('programs.tier.author')}</option>
          <option value="base">{t('programs.tier.base')}</option>
        </SelectField>
        <Field
          label={t('programForm.sport')}
          value={f.sport}
          onChange={(e) => set('sport', e.target.value)}
          error={msg('sport')}
          placeholder="streetlifting"
        />
      </div>

      <TranslatedField
        label={t('programForm.name')}
        value={f.name}
        onChange={(v) => set('name', v)}
        errors={perLocale('name')}
        maxLength={120}
      />
      <TranslatedField
        label={t('programForm.description')}
        value={f.description}
        onChange={(v) => set('description', v)}
        errors={perLocale('description')}
        multiline
      />

      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-1 text-sm text-ink-muted">{t('programForm.variants')}</legend>
        <p className="text-xs text-ink-muted">{t('programForm.variantsHint')}</p>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
          {f.variants.map((v, i) => (
            <div
              key={i}
              role="group"
              aria-label={v}
              className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line p-4"
            >
              <VariantName
                label={`${t('programForm.variants')} ${String(i + 1)}`}
                value={v}
                taken={(name) => f.variants.some((x, j) => j !== i && x === name)}
                onRename={(name) =>
                  onChange(
                    withVariants(
                      f,
                      variants.map((x, j) => (j === i ? { ...x, name } : x)),
                    ),
                  )
                }
              >
                {f.variants.length > 1 && (
                  <button
                    type="button"
                    aria-label={t('programForm.removeVariant', { v })}
                    onClick={() =>
                      onChange(
                        withVariants(
                          f,
                          variants.filter((_, j) => j !== i),
                        ),
                      )
                    }
                    className="grid size-10 place-items-center rounded-xl text-ink-muted hover:text-ink"
                  >
                    ×
                  </button>
                )}
              </VariantName>
              <FieldError>{msg(`variants.${String(i)}`)}</FieldError>
              {/* Keyed by place and name: an unsent step typed here never moves to another variant. */}
              <ProgressionField
                key={`${String(i)}:${v}`}
                value={f.progression[v]}
                onChange={(m) => set('progression', { ...f.progression, [v]: m })}
                errors={errorsUnder(errors, `progression.${v}`)}
              />
            </div>
          ))}
        </div>
        <div>
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              onChange(
                withVariants(f, [
                  ...variants,
                  { name: `variant-${String(f.variants.length + 1)}`, from: null },
                ]),
              )
            }
          >
            {t('programForm.addVariant')}
          </Button>
        </div>
        <FieldError>{msg('variants')}</FieldError>
      </fieldset>

      <div className="grid grid-cols-2 gap-4 sm:max-w-sm">
        <Field
          label={t('programForm.weeksPerBlock')}
          type="number"
          inputMode="numeric"
          min={1}
          max={12}
          value={String(f.weeksPerBlock)}
          onChange={(e) => set('weeksPerBlock', Number(e.target.value))}
          error={msg('weeksPerBlock')}
        />
        <Field
          label={t('programForm.blocks')}
          type="number"
          inputMode="numeric"
          min={1}
          max={12}
          value={String(f.blocks)}
          onChange={(e) => set('blocks', Number(e.target.value))}
          error={msg('blocks')}
        />
      </div>
    </section>
  );
}

/**
 * A variant's name. A name another variant has is kept here with "duplicate" and not passed on:
 * two variants under one key would lose one's rules and progression method.
 */
function VariantName({
  label,
  value,
  taken,
  onRename,
  children,
}: {
  label: string;
  value: string;
  taken: (name: string) => boolean;
  onRename: (name: string) => void;
  /** The remove button, inside the same pill. */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const errorId = useId();
  // What is typed, for the name it was typed over; a new name from outside wins.
  const [typed, setTyped] = useState({ over: value, text: value });
  const text = typed.over === value ? typed.text : value;
  const duplicate = text !== value;
  return (
    <div className="flex flex-col gap-1 self-start">
      <div className="flex items-center gap-1 rounded-xl border border-line bg-surface-sunken pl-3 has-[[aria-invalid=true]]:border-danger">
        <input
          aria-label={label}
          value={text}
          spellCheck={false}
          aria-invalid={duplicate ? true : undefined}
          aria-describedby={duplicate ? errorId : undefined}
          onChange={(e) => {
            const name = e.target.value;
            if (taken(name)) {
              setTyped({ over: value, text: name });
            } else {
              setTyped({ over: name, text: name });
              onRename(name);
            }
          }}
          className="h-10 w-32 bg-transparent text-ink focus:outline-none"
        />
        {children}
      </div>
      {duplicate && (
        <p id={errorId} className="text-xs text-danger">
          {t('fieldErrors.duplicate')}
        </p>
      )}
    </div>
  );
}
