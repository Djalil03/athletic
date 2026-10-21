import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, isNull, or, type SQL } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import {
  programs,
  programSessions,
  programTranslations,
  sessionExercises,
  sessionTranslations,
} from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import type { ProgramRepository } from '../domain/ports.js';
import type { Program, ProgramCopy, ProgramHeader, ProgramSession } from '../domain/program.js';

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
  ownerId: p.ownerId,
  translations: p.translations,
});

const toSession = (s: SessionRow): ProgramSession => ({
  id: s.id,
  key: s.key,
  position: s.position,
  translations: s.translations,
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

const visibleTo = (userId: Id) => or(isNull(programs.ownerId), eq(programs.ownerId, userId));

@Injectable()
export class DrizzleProgramRepository implements ProgramRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async listVisible(userId: Id): Promise<(ProgramHeader & { sessionCount: number })[]> {
    const rows = await this.db.query.programs.findMany({
      where: visibleTo(userId),
      with: { translations: true, sessions: { columns: { id: true } } },
      orderBy: [asc(programs.tier), asc(programs.slug)],
    });
    return rows.map((p) => ({ ...toHeader(p), sessionCount: p.sessions.length }));
  }

  findVisible(userId: Id, idOrSlug: string): Promise<Program | null> {
    const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
    return this.findOne(
      and(isUuid ? eq(programs.id, idOrSlug) : eq(programs.slug, idOrSlug), visibleTo(userId))!,
    );
  }

  findById(id: Id): Promise<Program | null> {
    return this.findOne(eq(programs.id, id));
  }

  private async findOne(where: SQL): Promise<Program | null> {
    const p = await this.db.query.programs.findFirst({
      where,
      with: {
        translations: true,
        sessions: {
          orderBy: asc(programSessions.position),
          with: { translations: true, exercises: { orderBy: asc(sessionExercises.position) } },
        },
      },
    });
    return p ? { ...toHeader(p), sessions: p.sessions.map(toSession) } : null;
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
}
