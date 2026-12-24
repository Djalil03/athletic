import i18n from 'i18next';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../api';
import { validationErrorsOf, validationSummary, validationText } from './validation';

const t = i18n.t.bind(i18n);
const failed = (fields: unknown[]) => new ApiError(400, { message: 'validation_failed', fields });

describe('validationText (task 062)', () => {
  it('names the bounds with the unit', () => {
    expect(validationText(t, { field: 'bodyweightKg', rule: 'min', min: 20, max: 300 })).toBe(
      'Вес тела — от 20 до 300 кг',
    );
    expect(validationText(t, { field: 'heightCm', rule: 'max', min: 100, max: 250 })).toBe(
      'Рост — от 100 до 250 см',
    );
  });

  it('a food measure left without grams: the field named, not the key', () => {
    expect(validationText(t, { field: 'measures.2.grams', rule: 'isNumber' })).toBe(
      'Граммы в мере — введите число',
    );
  });

  it('a name that is empty, too long; a field and a rule it does not know — never English', () => {
    expect(validationText(t, { field: 'displayName', rule: 'minLength', min: 1, max: 60 })).toBe(
      'Имя — обязательное поле',
    );
    expect(validationText(t, { field: 'displayName', rule: 'maxLength', min: 1, max: 60 })).toBe(
      'Имя — не длиннее 60 симв.',
    );
    expect(validationText(t, { field: 'sessions.0.mystery', rule: 'min', min: 1 })).toBe(
      'Проверь поле «mystery»',
    );
    expect(validationText(t, { field: 'bodyweightKg', rule: 'isWeird' })).toBe(
      'Проверь поле «Вес тела»',
    );
  });
});

describe('validationErrorsOf', () => {
  it('is null for any other error; field → text otherwise', () => {
    expect(validationErrorsOf(t, new ApiError(409, { message: 'email_taken' }))).toBeNull();
    const err = failed([{ field: 'bodyweightKg', rule: 'min', min: 20, max: 300 }]);
    expect(validationErrorsOf(t, err)).toEqual({ bodyweightKg: 'Вес тела — от 20 до 300 кг' });
    expect(validationSummary(t, err)).toBe('Вес тела — от 20 до 300 кг');
  });
});
