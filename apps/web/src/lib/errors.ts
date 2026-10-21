import type { TFunction } from 'i18next';
import { ApiError } from '../api/http';

const KNOWN = [
  'invalid_credentials',
  'email_taken',
  'not_the_current_session',
  'bodyweight_required',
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
