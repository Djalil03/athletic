import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, inArray, max, notInArray, sql } from 'drizzle-orm';
import type { Db, Tx } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import {
  programs,
  programSessions,
  programTranslations,
  sessionExercises,
  sessionTranslations,
} from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import {
  OWN_VARIANT,
  type MyProgramDraft,
  type MyWorkout,
  type MyWorkoutDraft,
} from '../domain/my-workout.js';
import type { MyLibraryRepository } from '../domain/ports.js';

const stamp = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** A slot of «моя тренировка»: double progression in its range, sets of its own. */
const slotValues = (sessionId: Id, position: number, e: MyWorkoutDraft['exercises'][number]) => ({
  sessionId,
  position,
  role: 'main' as const,
  exerciseId: e.exerciseId,
  alternativeIds: [],
  groupId: null,
  rules: {
    [OWN_VARIANT]: {
      type: 'double' as const,
      sets: e.sets,
      repsMin: e.repsMin,
      repsMax: e.repsMax,
    },
  },
  modifiers: null,
});

/**
 * «Мои тренировки» (task 037): sessions of a container programme of the athlete's (kind
 * library, never listed nor run), and «моя программа» (kind custom) whose sessions point at them.
 */
@Injectable()
export class DrizzleMyLibraryRepository implements MyLibraryRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async container(userId: Id): Promise<Id> {
    const found = await this.find(this.db, userId);
    if (found) return found;
    return this.db.transaction(async (tx) => {
      // Serialised per user: two first saves at once make one container.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`library:${userId}`}))`);
      const again = await this.find(tx, userId);
      if (again) return again;
      const [row] = await tx
        .insert(programs)
        .values({
          slug: `library-${userId}`,
          tier: 'custom',
          kind: 'library',
          sport: 'own',
          variants: [OWN_VARIANT],
          weeksPerBlock: 1,
          blocks: null,
          progression: { [OWN_VARIANT]: { type: 'double' } },
          ownerId: userId,
        })
        .returning({ id: programs.id });
      await tx
        .insert(programTranslations)
        .values({ programId: row.id, locale: 'ru', name: 'Мои тренировки' });
      return row.id;
    });
  }

  private async find(db: Db | Tx, userId: Id): Promise<Id | null> {
    const row = await db.query.programs.findFirst({
      where: and(eq(programs.ownerId, userId), eq(programs.kind, 'library')),
      columns: { id: true },
    });
    return row?.id ?? null;
  }

  async list(userId: Id): Promise<MyWorkout[]> {
    const containerId = await this.find(this.db, userId);
    if (!containerId) return [];
    const rows = await this.db.query.programSessions.findMany({
      where: eq(programSessions.programId, containerId),
      orderBy: asc(programSessions.position),
      with: { translations: true, exercises: { orderBy: asc(sessionExercises.position) } },
    });
    const uses = rows.length
      ? await this.db
          .select({ id: programSessions.sourceSessionId, n: count() })
          .from(programSessions)
          .where(
            inArray(
              programSessions.sourceSessionId,
              rows.map((r) => r.id),
            ),
          )
          .groupBy(programSessions.sourceSessionId)
      : [];
    const inPrograms = new Map(uses.map((u) => [u.id, u.n]));
    return rows.map((r) => ({
      id: r.id,
      name: r.translations[0]?.name ?? r.key,
      inPrograms: inPrograms.get(r.id) ?? 0,
      exercises: r.exercises.map((e) => {
        const rule = e.rules[OWN_VARIANT] as { sets: number; repsMin?: number; repsMax?: number };
        return {
          id: e.id,
          exerciseId: e.exerciseId,
          sets: rule.sets,
          repsMin: rule.repsMin ?? 8,
          repsMax: rule.repsMax ?? 12,
        };
      }),
    }));
  }

  async get(userId: Id, sessionId: Id): Promise<MyWorkout | null> {
    return (await this.list(userId)).find((w) => w.id === sessionId) ?? null;
  }

  async create(userId: Id, draft: MyWorkoutDraft): Promise<Id> {
    const containerId = await this.container(userId);
    return this.db.transaction(async (tx) => {
      const [last] = await tx
        .select({ p: max(programSessions.position) })
        .from(programSessions)
        .where(eq(programSessions.programId, containerId));
      const [session] = await tx
        .insert(programSessions)
        .values({ programId: containerId, position: (last?.p ?? -1) + 1, key: `w-${stamp()}` })
        .returning({ id: programSessions.id });
      await tx
        .insert(sessionTranslations)
        .values({ sessionId: session.id, locale: 'ru', name: draft.name.trim() });
      await tx
        .insert(sessionExercises)
        .values(draft.exercises.map((e, i) => slotValues(session.id, i, e)));
      return session.id;
    });
  }

  async replace(sessionId: Id, draft: MyWorkoutDraft): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(sessionTranslations).where(eq(sessionTranslations.sessionId, sessionId));
      await tx
        .insert(sessionTranslations)
        .values({ sessionId, locale: 'ru', name: draft.name.trim() });
      const kept: Id[] = [];
      for (const [i, e] of draft.exercises.entries()) {
        const values = slotValues(sessionId, i, e);
        if (e.id) {
          await tx.update(sessionExercises).set(values).where(eq(sessionExercises.id, e.id));
          kept.push(e.id);
        } else {
          const [row] = await tx
            .insert(sessionExercises)
            .values(values)
            .returning({ id: sessionExercises.id });
          kept.push(row.id);
        }
      }
      await tx
        .delete(sessionExercises)
        .where(
          and(eq(sessionExercises.sessionId, sessionId), notInArray(sessionExercises.id, kept)),
        );
    });
  }

  async remove(sessionId: Id): Promise<void> {
    await this.db.delete(programSessions).where(eq(programSessions.id, sessionId));
  }

  async createProgram(userId: Id, draft: MyProgramDraft): Promise<Id> {
    return this.db.transaction(async (tx) => {
      const [program] = await tx
        .insert(programs)
        .values({
          slug: `own-${stamp()}`,
          tier: 'custom',
          kind: 'custom',
          sport: 'own',
          variants: [OWN_VARIANT],
          weeksPerBlock: 1,
          blocks: null,
          progression: { [OWN_VARIANT]: { type: draft.method } },
          ownerId: userId,
        })
        .returning({ id: programs.id });
      await tx
        .insert(programTranslations)
        .values({ programId: program.id, locale: 'ru', name: draft.name.trim() });
      await writeSessions(tx, program.id, draft.sessionIds);
      return program.id;
    });
  }

  async ownProgram(userId: Id, programId: Id): Promise<boolean> {
    const row = await this.db.query.programs.findFirst({
      where: and(
        eq(programs.id, programId),
        eq(programs.ownerId, userId),
        eq(programs.kind, 'custom'),
      ),
      columns: { id: true },
    });
    return row !== undefined;
  }

  async replaceProgram(programId: Id, draft: MyProgramDraft): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .update(programs)
        .set({ progression: { [OWN_VARIANT]: { type: draft.method } } })
        .where(eq(programs.id, programId));
      await tx.delete(programTranslations).where(eq(programTranslations.programId, programId));
      await tx
        .insert(programTranslations)
        .values({ programId, locale: 'ru', name: draft.name.trim() });
      await writeSessions(tx, programId, draft.sessionIds);
    });
  }
}

/**
 * The programme's week in order. A session already in it keeps its row — the week and the logged
 * workouts point at it; the ones taken out are deleted (their workouts keep the log).
 */
async function writeSessions(tx: Tx, programId: Id, sourceIds: readonly Id[]): Promise<void> {
  const rows = await tx
    .select({ id: programSessions.id, source: programSessions.sourceSessionId })
    .from(programSessions)
    .where(eq(programSessions.programId, programId));
  const bySource = new Map(rows.map((r) => [r.source, r.id]));
  // Temporary keys first, so the order can change without hitting (program_id, key).
  await tx
    .update(programSessions)
    .set({ key: sql`'~' || ${programSessions.id}` })
    .where(eq(programSessions.programId, programId));
  const kept: Id[] = [];
  for (const [position, sourceSessionId] of sourceIds.entries()) {
    const key = `s${String(position + 1)}`;
    const id = bySource.get(sourceSessionId);
    if (id) {
      await tx.update(programSessions).set({ position, key }).where(eq(programSessions.id, id));
      kept.push(id);
    } else {
      const [row] = await tx
        .insert(programSessions)
        .values({ programId, position, key, sourceSessionId })
        .returning({ id: programSessions.id });
      kept.push(row.id);
    }
  }
  await tx
    .delete(programSessions)
    .where(and(eq(programSessions.programId, programId), notInArray(programSessions.id, kept)));
}
