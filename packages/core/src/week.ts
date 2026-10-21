/**
 * The week of a block as the notebook sees it (task 014, SPEC notebook N1–N3): the sessions of
 * the template in any order, each done, skipped or still to do. Not a queue any more: `next` is
 * a hint — the first one to do in template order.
 */

export type WeekSessionStatus = 'done' | 'skipped' | 'todo';

export interface WeekSettings {
  /** Days since the week's first workout after which Today offers to move on. */
  stalledAfterDays: number;
}

export const DEFAULT_WEEK_SETTINGS: WeekSettings = {
  stalledAfterDays: 10,
};

export interface WeekInput {
  /** The template's sessions in their order. */
  sessions: readonly string[];
  /** Sessions logged this week. */
  done: readonly string[];
  /** Sessions skipped this week ("Следующая неделя" with sessions left). */
  skipped: readonly string[];
  /** Local date (YYYY-MM-DD) of the week's first workout; null before it. */
  firstWorkoutOn: string | null;
  /** Today, local (YYYY-MM-DD). */
  today: string;
  stalledAfterDays?: number;
}

export interface WeekStatus {
  items: { sessionId: string; status: WeekSessionStatus }[];
  /** The first session to do, in template order; null when there is none. */
  next: string | null;
  /** Nothing left to do: the week closes. */
  complete: boolean;
  /** The week started long ago and is still open: offer "Следующая неделя". */
  stalled: boolean;
  /** Days since the week's first workout; null before it. */
  days: number | null;
}

const DAY = 86_400_000;
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);

/** Each session of the week with its status; a logged session counts as done even if skipped. */
export function weekStatus(input: WeekInput): WeekStatus {
  const stalledAfterDays = input.stalledAfterDays ?? DEFAULT_WEEK_SETTINGS.stalledAfterDays;
  const done = new Set(input.done);
  const skipped = new Set(input.skipped);
  const statusOf = (sessionId: string): WeekSessionStatus =>
    done.has(sessionId) ? 'done' : skipped.has(sessionId) ? 'skipped' : 'todo';
  const items = input.sessions.map((sessionId) => ({ sessionId, status: statusOf(sessionId) }));
  const next = items.find((i) => i.status === 'todo')?.sessionId ?? null;
  const complete = next === null;
  const days =
    input.firstWorkoutOn === null ? null : daysBetween(input.firstWorkoutOn, input.today);
  const stalled = !complete && days !== null && days >= stalledAfterDays;
  return { items, next, complete, stalled, days };
}
