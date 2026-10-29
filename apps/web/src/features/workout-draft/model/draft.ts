import type { Notebook } from '@/entities/workout';
import type { TodayDto } from '@/shared/api';

/**
 * The workout in progress kept on the device after every change (SPEC notebook T6): a closed tab
 * or a dead phone brings back "Продолжить тренировку?" with the same ticks and the same clientId.
 * Keyed by programme, block, week and session; a free workout has one key of its own. Storage
 * may be blocked: then there is no draft, nothing breaks.
 */
const PREFIX = 'athletic.draft:';

export const draftKey = (plan: TodayDto | null, ownSessionId?: string): string =>
  plan
    ? `${PREFIX}${plan.userProgram.id}:${String(plan.week.block)}:${String(plan.week.week)}:${plan.sessionId}`
    : ownSessionId
      ? `${PREFIX}own:${ownSessionId}`
      : `${PREFIX}free`;

const isNotebook = (v: unknown): v is Notebook =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Notebook).clientId === 'string' &&
  Array.isArray((v as Notebook).exercises);

export function loadDraft(key: string): Notebook | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isNotebook(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveDraft(key: string, notebook: Notebook): void {
  try {
    localStorage.setItem(key, JSON.stringify(notebook));
  } catch {
    /* blocked or full storage: the workout goes on without a draft */
  }
}

/** A rest older than this is over by now: not brought back (task 058). */
export const REST_RESTORE_MS = 15 * 60_000;

/** The rest of a draft to go on with, or null — none, or too old. */
export function draftRest(
  notebook: Notebook,
  now = Date.now(),
): { key: string; index: number; since: number } | null {
  const rest = notebook.rest;
  if (!rest || now - rest.since > REST_RESTORE_MS) return null;
  return { key: rest.exerciseKey, index: rest.index, since: rest.since };
}

export function clearDraft(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* blocked storage: nothing was kept */
  }
}
