import { LOCALES, type Locale } from '@athletic/core';
import { useTranslation } from 'react-i18next';
import type { FieldErrors } from '@/shared/lib';

/** Field error messages for paths relative to one part of the form. */
export function useFieldMessages(errors: FieldErrors) {
  const { t } = useTranslation();
  const msg = (path: string): string | undefined =>
    errors[path] ? t(`fieldErrors.${errors[path]}`) : undefined;
  const perLocale = (field: string) =>
    Object.fromEntries(LOCALES.map((l) => [l, msg(`${field}.${l}`)])) as Partial<
      Record<Locale, string>
    >;
  return { msg, perLocale };
}

/** Is there any error at or under `prefix`? */
export const hasErrors = (errors: FieldErrors, prefix: string) =>
  Object.keys(errors).some((p) => p === prefix || p.startsWith(`${prefix}.`));
