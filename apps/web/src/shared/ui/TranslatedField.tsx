import { LOCALES, type Locale } from '@athletic/core';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LocalizedText } from '../lib';
import { FieldError, Tabs } from './form';

const control =
  'rounded-xl bg-surface px-4 text-ink border border-line placeholder:text-ink-muted focus:border-ink focus:outline-none aria-[invalid=true]:border-danger';

/**
 * A content text in ru / kk / en: one input, language tabs above it. Tabs mark a missing
 * translation (hollow dot) and an error (red dot). Russian is the fallback, so it comes first.
 */
export function TranslatedField({
  label,
  value,
  onChange,
  errors = {},
  multiline = false,
  maxLength,
}: {
  label: string;
  value: LocalizedText;
  onChange: (value: LocalizedText) => void;
  /** Error message per language. */
  errors?: Partial<Record<Locale, string>>;
  multiline?: boolean;
  maxLength?: number;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [locale, setLocale] = useState<Locale>(() => LOCALES.find((l) => errors[l]) ?? LOCALES[0]);
  const current = value[locale];
  const props = {
    id,
    value: current,
    maxLength,
    'aria-invalid': errors[locale] ? true : undefined,
    onChange: (e: { target: { value: string } }) =>
      onChange({ ...value, [locale]: e.target.value }),
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm text-ink-muted">
          {label}
        </label>
        <Tabs
          label={label}
          value={locale}
          onChange={setLocale}
          items={LOCALES.map((l) => ({
            value: l,
            label: t(`language.${l}`),
            mark: errors[l] ? 'error' : !value[l].trim() && l !== 'ru' ? 'missing' : undefined,
            markLabel: errors[l] ? errors[l] : t('adminUi.noTranslation'),
          }))}
        />
      </div>
      {multiline ? (
        <textarea rows={4} className={`${control} py-3 leading-relaxed`} lang={locale} {...props} />
      ) : (
        <input className={`${control} h-12`} lang={locale} {...props} />
      )}
      <FieldError>
        {errors[locale] ??
          LOCALES.filter((l) => errors[l])
            .map((l) => t('adminUi.errorInTab', { lang: t(`language.${l}`) }))
            .join(' ')}
      </FieldError>
    </div>
  );
}
