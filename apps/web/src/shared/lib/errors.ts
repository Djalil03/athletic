import type { TFunction } from 'i18next';
import { ApiError } from '../api';
import { validationSummary } from './validation';

const KNOWN = [
  'invalid_credentials',
  'email_taken',
  'invite_required',
  'too_many_attempts',
  'changed_meanwhile',
  'empty_workout',
  'session_not_available',
  'week_mismatch',
  'bodyweight_required',
  'invalid_exercise',
  'invalid_program',
  'exercise_in_use',
  'program_in_use',
  'program_not_found',
  'exercise_not_found',
  'invalid_cursor',
  'client_id_reused',
  'performed_on_out_of_range',
  'workout_locked',
  'workout_not_found',
  'unknown_set',
  'food_not_found',
  'invalid_food',
  'invalid_barcode',
  'try_later',
  'invalid_amount',
  'amount_too_large',
  'too_many_meals',
  'invalid_meals',
  'date_out_of_range',
  'entry_not_found',
  'meal_not_found',
  'copy_same_day',
  'wrong_password',
  'reset_link_invalid',
  'last_admin',
  'user_not_found',
] as const;

/** «Try in n minutes» of a 429 (task 060): the seconds the API sends, rounded up. */
function retryMinutes(body: unknown): number {
  const seconds = (body as { details?: { retryAfterSeconds?: unknown } } | null)?.details
    ?.retryAfterSeconds;
  return typeof seconds === 'number' ? Math.max(1, Math.ceil(seconds / 60)) : 1;
}

/** API error codes → human text in the current language. */
export function errorText(t: TFunction, error: unknown): string {
  if (error instanceof ApiError) {
    // Some codes carry what they are about after a colon (unknown_set:<id>).
    const code = error.message.split(':')[0];
    if ((KNOWN as readonly string[]).includes(code))
      return t(`errors.${code}`, { n: retryMinutes(error.body) });
    // The fields of a failed body, worded here (task 062): the API sends rules, not sentences.
    const fields = validationSummary(t, error);
    if (fields) return fields;
  }
  return t('errors.generic');
}
