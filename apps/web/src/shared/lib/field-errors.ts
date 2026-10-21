import { ApiError } from '../api';

/** Field path (`sessions.1.key`) → error code. Forms show each one at its field. */
export type FieldErrors = Record<string, string>;

/** Per-field errors from a 400 response with `details: [{ path, code }]`, else null. */
export function fieldErrorsOf(error: unknown): FieldErrors | null {
  if (!(error instanceof ApiError) || error.status !== 400) return null;
  const details = (error.body as { details?: unknown } | null)?.details;
  if (!Array.isArray(details)) return null;
  const errors: FieldErrors = {};
  for (const d of details as { path?: unknown; code?: unknown }[]) {
    if (typeof d.path === 'string' && typeof d.code === 'string') errors[d.path] ??= d.code;
  }
  return errors;
}

/** `details` of an error response (e.g. where a thing is used), when the code matches. */
export function errorDetails<T>(error: unknown, code: string): T | null {
  if (!(error instanceof ApiError) || error.message !== code) return null;
  return (error.body as { details?: T } | null)?.details ?? null;
}
