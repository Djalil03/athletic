import type { TFunction } from 'i18next';
import { ApiError } from '../api';

const KNOWN = [
  'invalid_credentials',
  'email_taken',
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
] as const;

/** API error codes → human text in the current language. */
export function errorText(t: TFunction, error: unknown): string {
  if (error instanceof ApiError) {
    const code = error.message;
    if ((KNOWN as readonly string[]).includes(code)) return t(`errors.${code}`);
    if (error.status === 400 && Array.isArray((error.body as { message?: unknown })?.message)) {
      return (error.body as { message: string[] }).message.join('. ');
    }
  }
  return t('errors.generic');
}
