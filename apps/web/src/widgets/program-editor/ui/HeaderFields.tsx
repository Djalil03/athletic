import { useTranslation } from 'react-i18next';
import { withVariants, type ProgramForm } from '@/entities/program';
import type { FieldErrors } from '@/shared/lib';
import { LegacyButton, Field, FieldError, SelectField, TranslatedField } from '@/shared/ui';
import { useFieldMessages } from '../lib/errors';

interface Props {
  value: ProgramForm;
  onChange: (value: ProgramForm) => void;
  errors: FieldErrors;
}

/** Slug, tier, sport, variants, cycle length, name and description. */
export function HeaderFields({ value: f, onChange, errors }: Props) {
  const { t } = useTranslation();
  const { msg, perLocale } = useFieldMessages(errors);
  const set = <K extends keyof ProgramForm>(key: K, v: ProgramForm[K]) =>
    onChange({ ...f, [key]: v });
  const variants = f.variants.map((name) => ({ name, from: name }));

  return (
    <section className="flex flex-col gap-5 rounded-3xl bg-mat p-5 sm:p-6">
      <h3 className="font-display text-lg font-semibold">{t('programForm.header')}</h3>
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

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm text-dust">{t('programForm.variants')}</legend>
        <p className="text-xs text-dust">{t('programForm.variantsHint')}</p>
        <div className="flex flex-wrap items-start gap-2">
          {f.variants.map((v, i) => (
            <div key={i} className="flex flex-col gap-1">
              <div className="flex items-center gap-1 rounded-xl border border-rail bg-floor pl-3">
                <input
                  aria-label={`${t('programForm.variants')} ${String(i + 1)}`}
                  value={v}
                  spellCheck={false}
                  onChange={(e) =>
                    onChange(
                      withVariants(
                        f,
                        variants.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)),
                      ),
                    )
                  }
                  className="h-10 w-32 bg-transparent text-chalk focus:outline-none"
                />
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
                    className="grid size-10 place-items-center rounded-xl text-dust hover:text-chalk"
                  >
                    ×
                  </button>
                )}
              </div>
              <FieldError>{msg(`variants.${String(i)}`)}</FieldError>
            </div>
          ))}
          <LegacyButton
            type="button"
            variant="quiet"
            className="!h-10"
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
          </LegacyButton>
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
