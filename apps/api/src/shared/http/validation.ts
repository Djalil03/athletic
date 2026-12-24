import { BadRequestException } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { getMetadataStorage, type ValidationError } from 'class-validator';

/**
 * One field of a failed request body (task 062): where, which rule and, for the ones with bounds,
 * the bounds — the client words it in the user's language, so no English leaves the API.
 */
export interface ValidationField {
  /** Dotted path: `bodyweightKg`, `sessions.1.name`. */
  field: string;
  /** The class-validator rule: min, max, minLength, isEmail, isNotEmpty, … */
  rule: string;
  min?: number;
  max?: number;
}

/** The bounds the property declares, whichever of them failed: «от 20 до 300». */
function boundsOf(error: ValidationError): { min?: number; max?: number } {
  const target = error.target;
  if (!target) return {};
  const metas = getMetadataStorage()
    .getTargetValidationMetadatas(target.constructor, '', false, false)
    .filter((m) => m.propertyName === error.property);
  const value = (...names: string[]) => {
    const meta = metas.find((m) => names.includes(m.name ?? ''));
    const n = meta?.constraints?.[0] as unknown;
    return typeof n === 'number' ? n : undefined;
  };
  return {
    min: value('min', 'minLength', 'arrayMinSize'),
    max: value('max', 'maxLength', 'arrayMaxSize'),
  };
}

/** The first failing rule of every leaf field, nested ones with their path. */
export function validationFields(errors: ValidationError[], prefix = ''): ValidationField[] {
  return errors.flatMap((error) => {
    const field = prefix ? `${prefix}.${error.property}` : error.property;
    const own: ValidationField[] = error.constraints
      ? [{ field, rule: Object.keys(error.constraints)[0], ...boundsOf(error) }]
      : [];
    return [...own, ...validationFields(error.children ?? [], field)];
  });
}

/** ValidationPipe's exceptionFactory: 400 `{ message: 'validation_failed', fields: [...] }`. */
export const validationException = (errors: ValidationError[]) =>
  new BadRequestException({ message: 'validation_failed', fields: validationFields(errors) });

/** Spaces at the edges of a text are not part of it (names, task 062). */
export const Trim = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));
