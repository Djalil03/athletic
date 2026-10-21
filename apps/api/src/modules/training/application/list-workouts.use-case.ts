import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { CATALOG_READER, type CatalogReader } from '../domain/catalog-reader.port.js';
import { InvalidCursorError } from '../domain/errors.js';
import {
  PROGRESS_READER,
  TRAINING_UNIT_OF_WORK,
  type ProgressReader,
  type TrainingUnitOfWork,
  type WorkoutCursor,
} from '../domain/repositories.js';
import { isEditable } from '../domain/workout-edit.js';
import { Clock } from './clock.js';
import { ProgramContexts } from './program-contexts.js';
import type { WorkoutHistoryView } from './views.js';
import { editContext } from './workout-edit.use-cases.js';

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
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
    private readonly programs: ProgramContexts,
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    private readonly clock: Clock,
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
    const editing = await editContext(this.uow, userId, this.clock.utcToday());
    const [contexts, exercises] = await Promise.all([
      this.programs.load(
        userId,
        items.map((w) => w.userProgramId),
        locale,
      ),
      this.catalog.exercisesByIds(
        items.flatMap((w) => w.exercises.map((e) => e.exerciseId)),
        locale,
      ),
    ]);
    const last = items.at(-1);
    return {
      items: items.map((w) => {
        const context = w.userProgramId ? contexts.get(w.userProgramId) : undefined;
        return {
          id: w.id,
          kind: w.kind,
          performedOn: w.performedOn,
          notes: w.notes,
          editable: w.kind !== 'skip' && isEditable({ ...w, kind: w.kind }, editing),
          sessionName: context?.sessionName(w.sessionId) ?? null,
          readiness: w.readiness,
          block: w.block,
          week: w.week,
          phase: context?.phaseAt(w.block, w.week) ?? null,
          exercises: w.exercises.map((e) => ({
            exerciseId: e.exerciseId,
            name: exercises.get(e.exerciseId)?.name ?? '',
            sets: e.sets,
            outcome: e.result?.outcome ?? null,
            missedReps: e.result?.missedReps ?? null,
            oneRepMaxBefore: e.result?.oneRepMaxBefore ?? null,
            oneRepMaxAfter: e.result?.oneRepMaxAfter ?? null,
          })),
        };
      }),
      nextCursor: rows.length > page.limit && last ? encode(last) : null,
    };
  }
}
