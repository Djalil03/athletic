export * from './domain-error.js';
export * from './translation.js';

/** Entity identifier (UUID). */
export type Id = string;

/** Today as an ISO date (YYYY-MM-DD), UTC. */
export const isoToday = (): string => new Date().toISOString().slice(0, 10);

/** A field-level validation error: `path` is dot-separated (`sessions.1.key`), `code` is translated. */
export interface FieldError {
  path: string;
  code: string;
}
