import type { Equipment, ProgramProgression, TemplateSlot } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  countDistinct,
  eq,
  inArray,
  isNull,
  ne,
  notInArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { Db, Tx } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { assertUnchanged } from '../../../shared/db/optimistic-lock.js';
import {
  exercises,
  programs,
  programSessions,
  programTranslations,
  sessionExercises,
  sessionTranslations,
  userPrograms,
} from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import type { ProgramRepository } from '../domain/ports.js';
import type { ProgramDraft, ProgramUsage } from '../domain/program-draft.js';
import type {
  Program,
  ProgramCopy,
  ProgramHeader,
  ProgramSession,
  SessionSlot,
} from '../domain/program.js';
import { cleanTranslations } from '../domain/translations.js';

type ProgramRow = typeof programs.$inferSelect & { translations: ProgramHeader['translations'] };
type SessionRow = typeof programSessions.$inferSelect & {
  translations: ProgramSession['translations'];
  exercises: (typeof sessionExercises.$inferSelect)[];
};

const toHeader = (p: ProgramRow): ProgramHeader => ({
  id: p.id,
  slug: p.slug,
  tier: p.tier,
  sport: p.sport,
  variants: p.variants,
  weeksPerBlock: p.weeksPerBlock,
  blocks: p.blocks,
  progression: p.progression,
  ownerId: p.ownerId,
  translations: p.translations,
  kind: p.kind,
  goal: p.goal,
  level: p.level,
  daysPerWeek: p.daysPerWeek,
  sessionMinutes: p.sessionMinutes,
  equipment: p.equipment,
  published: p.published,
  updatedAt: p.updatedAt,
});

const toSession = (s: SessionRow): ProgramSession => ({
  id: s.id,
  key: s.key,
  position: s.position,
  translations: s.translations,
  sourceSessionId: s.sourceSessionId,
  exercises: s.exercises.map((e) => ({
    id: e.id,
    position: e.position,
    role: e.role,
    exerciseId: e.exerciseId,
    alternativeIds: e.alternativeIds,
    groupId: e.groupId,
    rules: e.rules,
    modifiers: e.modifiers,
  })),
});

const toProgram = (p: ProgramRow & { sessions: SessionRow[] }): Program => ({
  ...toHeader(p),
  sessions: p.sessions.map(toSession),
});

/**
 * «Моя программа» (task 037): a session that is one of «мои тренировки» takes that one's name
 * and slots — the programme always runs the current version of the workout.
 */
async function withSources(db: Db | Tx, program: Program): Promise<Program> {
  const ids = program.sessions.flatMap((s) => (s.sourceSessionId ? [s.sourceSessionId] : []));
  if (ids.length === 0) return program;
  const rows = await db.query.programSessions.findMany({
    where: inArray(programSessions.id, ids),
    with: { translations: true, exercises: { orderBy: asc(sessionExercises.position) } },
  });
  const sources = new Map(rows.map((r) => [r.id, toSession(r)]));
  return {
    ...program,
    sessions: program.sessions.map((s) => {
      const source = s.sourceSessionId ? sources.get(s.sourceSessionId) : undefined;
      return source ? { ...s, translations: source.translations, exercises: source.exercises } : s;
    }),
  };
}

const withSessions = {
  translations: true,
  sessions: {
    orderBy: asc(programSessions.position),
    with: { translations: true, exercises: { orderBy: asc(sessionExercises.position) } },
  },
} as const;

/** Their own programmes, and the shared ones — unpublished ones only for the admin. */
/** Their own programmes, and the shared ones — unpublished ones only for the admin. The
 * container of «мои тренировки» is never a programme to list or open (task 037). */
const visibleTo = (userId: Id, admin = false) =>
  and(
    ne(programs.kind, 'library'),
    or(
      eq(programs.ownerId, userId),
      admin
        ? isNull(programs.ownerId)
        : and(isNull(programs.ownerId), eq(programs.published, true)),
    ),
  );
/** Author and base programmes — the ones the admin edits. */
const shared = ne(programs.tier, 'custom');

@Injectable()
export class DrizzleProgramRepository implements ProgramRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async listVisible(
    userId: Id,
    options: { admin?: boolean; goal?: string; level?: string; days?: number } = {},
  ): Promise<(ProgramHeader & { sessionCount: number; slots: TemplateSlot[][] })[]> {
    const { admin, goal, level, days } = options;
    const rows = await this.db.query.programs.findMany({
      where: and(
        visibleTo(userId, admin),
        goal ? sql`${programs.goal}::text = ${goal}` : undefined,
        level ? sql`${programs.level}::text = ${level}` : undefined,
        days !== undefined ? sql`${days} = any(${programs.daysPerWeek})` : undefined,
      ),
      with: {
        translations: true,
        sessions: {
          columns: { id: true },
          orderBy: asc(programSessions.position),
          with: {
            exercises: {
              columns: { exerciseId: true, rules: true },
              orderBy: asc(sessionExercises.position),
            },
          },
        },
      },
      orderBy: [asc(programs.tier), asc(programs.slug)],
    });
    // What a slot's exercise adds to a session's length: its mechanic and kit (task 062).
    const ids = [
      ...new Set(
        rows.flatMap((p) => p.sessions.flatMap((s) => s.exercises.map((e) => e.exerciseId))),
      ),
    ];
    const kit = new Map(
      (ids.length === 0
        ? []
        : await this.db
            .select({
              id: exercises.id,
              mechanic: exercises.mechanic,
              equipment: exercises.equipment,
              bodyweightLoaded: exercises.bodyweightLoaded,
            })
            .from(exercises)
            .where(inArray(exercises.id, ids))
      ).map((e) => [e.id, e]),
    );
    return rows.map((p) => ({
      ...toHeader(p),
      sessionCount: p.sessions.length,
      slots: p.sessions.map((s) =>
        s.exercises.flatMap((e) => {
          const x = kit.get(e.exerciseId);
          return x
            ? [
                {
                  rules: e.rules,
                  mechanic: x.mechanic,
                  equipment: x.equipment as Equipment[],
                  bodyweightLoaded: x.bodyweightLoaded,
                },
              ]
            : [];
        }),
      ),
    }));
  }

  findVisible(userId: Id, idOrSlug: string, admin = false): Promise<Program | null> {
    const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
    return this.findOne(
      and(
        isUuid ? eq(programs.id, idOrSlug) : eq(programs.slug, idOrSlug),
        visibleTo(userId, admin),
      )!,
    );
  }

  findById(id: Id): Promise<Program | null> {
    return this.findOne(eq(programs.id, id));
  }

  findSharedByIdOrSlug(idOrSlug: string): Promise<Program | null> {
    const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
    return this.findOne(
      and(
        isUuid ? eq(programs.id, idOrSlug) : eq(programs.slug, idOrSlug),
        isNull(programs.ownerId),
        ne(programs.kind, 'library'),
      )!,
    );
  }

  private async findOne(where: SQL): Promise<Program | null> {
    const p = await this.db.query.programs.findFirst({ where, with: withSessions });
    return p ? withSources(this.db, toProgram(p)) : null;
  }

  async insertCopy(copy: ProgramCopy): Promise<Id> {
    return this.db.transaction(async (tx) => {
      const [program] = await tx
        .insert(programs)
        .values({
          slug: copy.slug,
          tier: 'custom',
          sport: copy.sport,
          variants: copy.variants,
          weeksPerBlock: copy.weeksPerBlock,
          blocks: copy.blocks,
          progression: copy.progression,
          ownerId: copy.ownerId,
          sourceProgramId: copy.sourceProgramId,
        })
        .returning({ id: programs.id });

      const translations = await tx.query.programTranslations.findMany({
        where: eq(programTranslations.programId, copy.sourceProgramId),
      });
      if (translations.length) {
        await tx
          .insert(programTranslations)
          .values(translations.map((t) => ({ ...t, programId: program.id })));
      }

      for (const s of copy.sessions) {
        const [session] = await tx
          .insert(programSessions)
          .values({ programId: program.id, position: s.position, key: s.key })
          .returning({ id: programSessions.id });
        const names = await tx.query.sessionTranslations.findMany({
          where: eq(sessionTranslations.sessionId, s.sourceSessionId),
        });
        if (names.length) {
          await tx
            .insert(sessionTranslations)
            .values(names.map((n) => ({ ...n, sessionId: session.id })));
        }
        if (s.exercises.length) {
          await tx
            .insert(sessionExercises)
            .values(s.exercises.map((e) => ({ ...e, sessionId: session.id })));
        }
      }
      return program.id;
    });
  }

  async listShared(): Promise<Program[]> {
    const rows = await this.db.query.programs.findMany({
      where: shared,
      with: withSessions,
      orderBy: [asc(programs.tier), asc(programs.slug)],
    });
    return rows.map(toProgram);
  }

  findShared(id: Id): Promise<Program | null> {
    return this.findOne(and(eq(programs.id, id), shared)!);
  }

  async slugTaken(slug: string, exceptId?: Id): Promise<boolean> {
    const row = await this.db.query.programs.findFirst({
      where: exceptId
        ? and(eq(programs.slug, slug), ne(programs.id, exceptId))
        : eq(programs.slug, slug),
      columns: { id: true },
    });
    return row !== undefined;
  }

  async usage(id: Id): Promise<ProgramUsage> {
    const [row] = await this.db
      .select({
        users: countDistinct(userPrograms.userId),
        activeUsers:
          sql<number>`count(distinct ${userPrograms.userId}) filter (where ${userPrograms.status} = 'active')`.mapWith(
            Number,
          ),
      })
      .from(userPrograms)
      .where(eq(userPrograms.programId, id));
    return { activeUsers: row.activeUsers, users: row.users };
  }

  async activeUsers(ids: readonly Id[]): Promise<Map<Id, number>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db
      .select({ programId: userPrograms.programId, n: countDistinct(userPrograms.userId) })
      .from(userPrograms)
      .where(and(inArray(userPrograms.programId, [...ids]), eq(userPrograms.status, 'active')))
      .groupBy(userPrograms.programId);
    return new Map(rows.map((r) => [r.programId, r.n]));
  }

  create(draft: ProgramDraft): Promise<Id> {
    return this.db.transaction(async (tx) => {
      const [program] = await tx
        .insert(programs)
        .values(headerValues(draft))
        .returning({ id: programs.id });
      await writeTemplate(tx, program.id, draft);
      return program.id;
    });
  }

  async replace(id: Id, draft: ProgramDraft, expected?: Date): Promise<void> {
    await this.db.transaction(async (tx) => {
      await assertUnchanged(tx, programs, programs, id, expected);
      await tx
        .update(programs)
        .set({ ...headerValues(draft), updatedAt: new Date() })
        .where(eq(programs.id, id));
      await tx.delete(programTranslations).where(eq(programTranslations.programId, id));
      // Temporary keys first, so sessions can swap keys without hitting (program_id, key).
      await tx
        .update(programSessions)
        .set({ key: sql`'~' || ${programSessions.id}` })
        .where(eq(programSessions.programId, id));
      await writeTemplate(tx, id, draft);
    });
  }

  async delete(id: Id): Promise<void> {
    await this.db.delete(programs).where(eq(programs.id, id));
  }

  async setPublished(id: Id, published: boolean): Promise<void> {
    await this.db.update(programs).set({ published }).where(eq(programs.id, id));
  }
}

const headerValues = (d: ProgramDraft) => ({
  slug: d.slug,
  tier: d.tier,
  sport: d.sport.trim(),
  variants: d.variants,
  weeksPerBlock: d.weeksPerBlock,
  blocks: d.blocks,
  // Checked by validateProgramDraft (validateProgression) before any save.
  progression: d.progression as ProgramProgression,
  goal: d.goal,
  level: d.level,
  daysPerWeek: d.daysPerWeek,
  sessionMinutes: d.sessionMinutes,
  equipment: d.equipment,
});

/**
 * Writes translations, sessions and slots of a programme. Rows with an id are updated in place
 * (user choices and logged workouts point at them), the rest are inserted; whatever is no longer
 * in the draft is deleted at the end — after slots moved between sessions have been moved.
 */
async function writeTemplate(tx: Tx, programId: Id, d: ProgramDraft): Promise<void> {
  const translations = cleanTranslations(d.translations);
  if (translations.length)
    await tx.insert(programTranslations).values(translations.map((t) => ({ ...t, programId })));

  const sessionIds: Id[] = [];
  const slotIds: Id[] = [];
  for (const [position, s] of d.sessions.entries()) {
    let sessionId = s.id;
    if (sessionId) {
      await tx
        .update(programSessions)
        .set({ position, key: s.key })
        .where(eq(programSessions.id, sessionId));
      await tx.delete(sessionTranslations).where(eq(sessionTranslations.sessionId, sessionId));
    } else {
      const [row] = await tx
        .insert(programSessions)
        .values({ programId, position, key: s.key })
        .returning({ id: programSessions.id });
      sessionId = row.id;
    }
    sessionIds.push(sessionId);
    const names = cleanTranslations(s.translations);
    if (names.length) {
      const id = sessionId;
      await tx.insert(sessionTranslations).values(names.map((n) => ({ ...n, sessionId: id })));
    }

    for (const [slotPosition, e] of s.exercises.entries()) {
      const values = {
        sessionId,
        position: slotPosition,
        role: e.role,
        exerciseId: e.exerciseId,
        alternativeIds: e.alternativeIds,
        groupId: e.groupId,
        // validateProgramDraft has checked every rule with core's validateRule.
        rules: e.rules as SessionSlot['rules'],
        modifiers: e.modifiers,
      };
      if (e.id) {
        await tx.update(sessionExercises).set(values).where(eq(sessionExercises.id, e.id));
        slotIds.push(e.id);
      } else {
        const [row] = await tx
          .insert(sessionExercises)
          .values(values)
          .returning({ id: sessionExercises.id });
        slotIds.push(row.id);
      }
    }
  }

  const ofProgram = tx
    .select({ id: programSessions.id })
    .from(programSessions)
    .where(eq(programSessions.programId, programId));
  await tx
    .delete(sessionExercises)
    .where(
      and(inArray(sessionExercises.sessionId, ofProgram), notInArray(sessionExercises.id, slotIds)),
    );
  // Their workouts keep the log; workouts.session_id becomes null (ON DELETE SET NULL).
  await tx
    .delete(programSessions)
    .where(
      and(eq(programSessions.programId, programId), notInArray(programSessions.id, sessionIds)),
    );
}
