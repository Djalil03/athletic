import type { Locale } from '@athletic/core';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, arrayContains, asc, eq, inArray, isNull, or, type SQL } from 'drizzle-orm';
import { pickTranslation } from '../shared/kernel/index.js';
import type { Db } from '../shared/db/client.js';
import { DB } from '../shared/db/db.module.js';
import {
  exercises,
  programs,
  programSessions,
  programTranslations,
  sessionExercises,
  sessionTranslations,
} from '../shared/db/schema.js';
import type {
  ExerciseDto,
  ExerciseQueryDto,
  ProgramDetailDto,
  ProgramSessionDto,
  ProgramSummaryDto,
} from './catalog.dto.js';

type ExerciseWithTranslations = typeof exercises.$inferSelect & {
  translations: { locale: string; name: string; technique: string | null }[];
};

export function toExerciseDto(e: ExerciseWithTranslations, locale: Locale): ExerciseDto {
  const t = pickTranslation(e.translations, locale);
  return {
    id: e.id,
    slug: e.slug,
    name: t?.name ?? e.slug,
    technique: t?.technique ?? null,
    equipment: e.equipment,
    primaryMuscles: e.primaryMuscles,
    secondaryMuscles: e.secondaryMuscles,
    movements: e.movements,
    bodyweightLoaded: e.bodyweightLoaded,
    repTolerance: e.repTolerance,
  };
}

@Injectable()
export class CatalogService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async listExercises(userId: string, q: ExerciseQueryDto, locale: Locale): Promise<ExerciseDto[]> {
    const filters: SQL[] = [or(isNull(exercises.ownerId), eq(exercises.ownerId, userId))!];
    if (q.muscle)
      filters.push(
        or(
          arrayContains(exercises.primaryMuscles, [q.muscle]),
          arrayContains(exercises.secondaryMuscles, [q.muscle]),
        )!,
      );
    if (q.movement) filters.push(arrayContains(exercises.movements, [q.movement]));
    if (q.equipment) filters.push(arrayContains(exercises.equipment, [q.equipment]));

    const rows = await this.db.query.exercises.findMany({
      where: and(...filters),
      with: { translations: true },
      orderBy: asc(exercises.slug),
    });
    return rows.map((r) => toExerciseDto(r, locale));
  }

  async exercisesByIds(ids: readonly string[], locale: Locale): Promise<Map<string, ExerciseDto>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db.query.exercises.findMany({
      where: inArray(exercises.id, [...new Set(ids)]),
      with: { translations: true },
    });
    return new Map(rows.map((r) => [r.id, toExerciseDto(r, locale)]));
  }

  /** Author and base programmes for everyone, custom ones only for their owner. */
  async listPrograms(userId: string, locale: Locale): Promise<ProgramSummaryDto[]> {
    const rows = await this.db.query.programs.findMany({
      where: or(isNull(programs.ownerId), eq(programs.ownerId, userId)),
      with: { translations: true, sessions: { columns: { id: true } } },
      orderBy: [asc(programs.tier), asc(programs.slug)],
    });
    return rows.map((p) => this.toSummary(p, locale, p.sessions.length));
  }

  async getProgram(userId: string, idOrSlug: string, locale: Locale): Promise<ProgramDetailDto> {
    const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
    const program = await this.db.query.programs.findFirst({
      where: and(
        isUuid ? eq(programs.id, idOrSlug) : eq(programs.slug, idOrSlug),
        or(isNull(programs.ownerId), eq(programs.ownerId, userId)),
      ),
      with: {
        translations: true,
        sessions: {
          orderBy: asc(programSessions.position),
          with: { translations: true, exercises: { orderBy: asc(sessionExercises.position) } },
        },
      },
    });
    if (!program) throw new NotFoundException('program_not_found');

    const exerciseIds = program.sessions.flatMap((s) =>
      s.exercises.flatMap((e) => [e.exerciseId, ...e.alternativeIds]),
    );
    const byId = await this.exercisesByIds(exerciseIds, locale);

    const sessions: ProgramSessionDto[] = program.sessions.map((s) => ({
      id: s.id,
      key: s.key,
      position: s.position,
      name: pickTranslation(s.translations, locale)?.name ?? s.key,
      exercises: s.exercises.map((e) => ({
        id: e.id,
        position: e.position,
        role: e.role,
        exercise: byId.get(e.exerciseId)!,
        alternatives: e.alternativeIds.map((id) => byId.get(id)!).filter(Boolean),
        groupId: e.groupId,
        rules: e.rules,
        modifiers: e.modifiers ?? null,
      })),
    }));

    return { ...this.toSummary(program, locale, sessions.length), sessions };
  }

  /** Copies any visible programme into the user's own (tier = custom) so they can edit it. */
  async copyProgram(userId: string, idOrSlug: string, locale: Locale): Promise<ProgramDetailDto> {
    const source = await this.getProgram(userId, idOrSlug, locale);
    const newId = await this.db.transaction(async (tx) => {
      const [copy] = await tx
        .insert(programs)
        .values({
          slug: `${source.slug}-copy-${Date.now().toString(36)}`,
          tier: 'custom',
          sport: source.sport,
          variants: source.variants,
          weeksPerBlock: source.weeksPerBlock,
          blocks: source.blocks,
          ownerId: userId,
          sourceProgramId: source.id,
        })
        .returning({ id: programs.id });

      const translations = await tx.query.programTranslations.findMany({
        where: eq(programTranslations.programId, source.id),
      });
      if (translations.length) {
        await tx
          .insert(programTranslations)
          .values(translations.map((t) => ({ ...t, programId: copy.id })));
      }

      for (const s of source.sessions) {
        const [session] = await tx
          .insert(programSessions)
          .values({ programId: copy.id, position: s.position, key: s.key })
          .returning({ id: programSessions.id });
        const names = await tx.query.sessionTranslations.findMany({
          where: eq(sessionTranslations.sessionId, s.id),
        });
        if (names.length) {
          await tx
            .insert(sessionTranslations)
            .values(names.map((n) => ({ ...n, sessionId: session.id })));
        }
        if (s.exercises.length) {
          await tx.insert(sessionExercises).values(
            s.exercises.map((e) => ({
              sessionId: session.id,
              position: e.position,
              role: e.role,
              exerciseId: e.exercise.id,
              alternativeIds: e.alternatives.map((a) => a.id),
              groupId: e.groupId,
              rules: e.rules as never,
              modifiers: e.modifiers ?? null,
            })),
          );
        }
      }
      return copy.id;
    });
    return this.getProgram(userId, newId, locale);
  }

  private toSummary(
    p: typeof programs.$inferSelect & {
      translations: { locale: string; name: string; description: string | null }[];
    },
    locale: Locale,
    sessionsPerWeek: number,
  ): ProgramSummaryDto {
    const t = pickTranslation(p.translations, locale);
    return {
      id: p.id,
      slug: p.slug,
      tier: p.tier,
      sport: p.sport,
      name: t?.name ?? p.slug,
      description: t?.description ?? null,
      variants: p.variants,
      weeksPerBlock: p.weeksPerBlock,
      blocks: p.blocks,
      sessionsPerWeek,
    };
  }
}
