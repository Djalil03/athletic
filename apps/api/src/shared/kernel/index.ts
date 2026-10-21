export * from './domain-error.js';
export * from './translation.js';

/** Entity identifier (UUID). */
export type Id = string;

/** Today as an ISO date (YYYY-MM-DD), UTC. */
export const isoToday = (): string => new Date().toISOString().slice(0, 10);
