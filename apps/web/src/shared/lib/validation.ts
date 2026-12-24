import type { TFunction } from 'i18next';
import { ApiError } from '../api';

/** One field of a 400 `validation_failed` (task 062): where, which rule, the declared bounds. */
export interface ValidationField {
  field: string;
  rule: string;
  min?: number;
  max?: number;
}

/** The fields of a `validation_failed` answer; null for any other error. */
export function validationFieldsOf(error: unknown): ValidationField[] | null {
  if (!(error instanceof ApiError) || error.status !== 400 || error.message !== 'validation_failed')
    return null;
  const fields = (error.body as { fields?: unknown } | null)?.fields;
  if (!Array.isArray(fields)) return null;
  return (fields as ValidationField[]).filter(
    (f) => typeof f?.field === 'string' && typeof f.rule === 'string',
  );
}

/**
 * «Вес тела — от 20 до 300 кг»: a field's failure in the user's language. A field or a rule not
 * known here gets «Проверь поле «…»» — never the English of the validator.
 */
export function validationText(t: TFunction, f: ValidationField): string {
  const key = f.field.split('.').at(-1) ?? f.field;
  const name = t(`validation.field.${key}`, { defaultValue: '' });
  if (!name) return t('validation.check', { name: key });
  const unitText = t(`validation.unit.${key}`, { defaultValue: '' });
  const unit = unitText ? ` ${unitText}` : '';
  const p = { name, min: f.min, max: f.max, unit };
  switch (f.rule) {
    case 'min':
    case 'max':
      if (f.min !== undefined && f.max !== undefined) return t('validation.range', p);
      return f.rule === 'min' ? t('validation.atLeast', p) : t('validation.atMost', p);
    case 'minLength':
      return f.min === 1 ? t('validation.required', p) : t('validation.tooShort', p);
    case 'maxLength':
      return t('validation.tooLong', p);
    case 'isNotEmpty':
    case 'isDefined':
    case 'isString':
      return t('validation.required', p);
    case 'isNumber':
      return t('validation.number', p);
    case 'isEmail':
      return t('validation.email');
    case 'arrayMaxSize':
      return t('validation.tooMany', p);
    default:
      return t('validation.check', { name });
  }
}

/** Field → its text, to show each at its input; null when this is not a validation error. */
export function validationErrorsOf(t: TFunction, error: unknown): Record<string, string> | null {
  const fields = validationFieldsOf(error);
  if (!fields) return null;
  const out: Record<string, string> = {};
  for (const f of fields) out[f.field] ??= validationText(t, f);
  return out;
}

/** The same, joined in one line for a note that has no field to point at. */
export function validationSummary(t: TFunction, error: unknown): string | null {
  const texts = validationErrorsOf(t, error);
  return texts ? [...new Set(Object.values(texts))].join('. ') : null;
}
