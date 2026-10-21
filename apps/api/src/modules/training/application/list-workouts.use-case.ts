import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { InvalidCursorError, WorkoutNotFoundError } from '../domain/errors.js';
import {
  PROGRESS_READER,
  type ProgressReader,
  type WorkoutCursor,
} from '../domain/repositories.js';
import type { WorkoutHistoryItemView, WorkoutHistoryView } from './views.js';
import { WorkoutHistoryPresenter } from './workout-history.presenter.js';

/** The cursor is opaque to clients: base64url of the last item's sort key. */
const encode = (c: WorkoutCursor) =>
  Buffer.from(JSON.stringify([c.performedOn, c.createdAt.toISOString(), c.id])).toString(
    'base64url',
  );

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function decode(cursor: string): WorkoutCursor {
  let parts: unknown;
  try {
    parts = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch {
    throw new InvalidCursorError();
  }
  if (!Array.isArray(parts) || parts.length !== 3) throw new InvalidCursorError();
  const [performedOn, createdAt, id] = parts as unknown[];
  const at = typeof createdAt === 'string' ? new Date(createdAt) : null;
  if (
    typeof performedOn !== 'string' ||
    !DATE.test(performedOn) ||
    !at ||
    Number.isNaN(at.getTime()) ||
    typeof id !== 'string' ||
    !UUID.test(id)
  ) {
    throw new InvalidCursorError();
  }
  return { performedOn, createdAt: at, id };
}

/** The workout feed, newest first, a page at a time. */
@Injectable()
export class ListWorkouts {
  constructor(
    @Inject(PROGRESS_READER) private readonly progress: ProgressReader,
    private readonly presenter: WorkoutHistoryPresenter,
  ) {}

  async execute(
    userId: Id,
    page: { cursor?: string; limit: number },
    locale: Locale,
  ): Promise<WorkoutHistoryView> {
    const after = page.cursor ? decode(page.cursor) : null;
    // One extra row says whether there is a next page.
    const rows = await this.progress.workouts(userId, after, page.limit + 1);
    const items = rows.slice(0, page.limit);
    const last = items.at(-1);
    return {
      items: await this.presenter.present(userId, items, locale),
      nextCursor: rows.length > page.limit && last ? encode(last) : null,
    };
  }
}

/** One workout of the feed, to correct it (task 022). */
@Injectable()
export class GetWorkout {
  constructor(
    @Inject(PROGRESS_READER) private readonly progress: ProgressReader,
    private readonly presenter: WorkoutHistoryPresenter,
  ) {}

  async execute(userId: Id, workoutId: Id, locale: Locale): Promise<WorkoutHistoryItemView> {
    const entry = await this.progress.workout(userId, workoutId);
    if (!entry) throw new WorkoutNotFoundError();
    const [item] = await this.presenter.present(userId, [entry], locale);
    return item;
  }
}
