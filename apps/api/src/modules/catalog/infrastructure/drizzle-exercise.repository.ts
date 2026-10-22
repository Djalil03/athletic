import { Inject, Injectable } from '@nestjs/common';
import type { Locale } from '@athletic/core';
import { and, arrayContains, asc, count, eq, inArray, isNull, or, type SQL } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import {
  exercises,
  exerciseTranslations,
  programSessions,
  programs,
  sessionExercises,
  setLogs,
} from '../../../shared/db/schema.js';
import { pickTranslation, type Id } from '../../../shared/kernel/index.js';
import type { Exercise, ExerciseDraft, ExerciseFilter, ExerciseUsage } from '../domain/exercise.js';
import { cleanTranslations } from '../domain/translations.js';
import type { ExerciseRepository } from '../domain/ports.js';

type Row = typeof exercises.$inferSelect & { translations: Exercise['translations'] };

const toExercise = (r: Row): Exercise => ({
  id: r.id,
  slug: r.slug,
  equipment: r.equipment,
  primaryMuscles: r.primaryMuscles,
  secondaryMuscles: r.secondaryMuscles,
  movements: r.movements,
  bodyweightLoaded: r.bodyweightLoaded,
  repTolerance: r.repTolerance,
  category: r.category,
  level: r.level,
  mechanic: r.mechanic,
  force: r.force,
  images: r.images,
  source: r.source,
  sourceRef: r.sourceRef,
  hidden: r.hidden,
  translations: r.translations,
});

@Injectable()
export class DrizzleExerciseRepository implements ExerciseRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async listVisible(userId: Id, filter: ExerciseFilter): Promise<Exercise[]> {
    const filters: SQL[] = [
      or(isNull(exercises.ownerId), eq(exercises.ownerId, userId))!,
      eq(exercises.hidden, false),
    ];
    if (filter.muscle)
      filters.push(
        or(
          arrayContains(exercises.primaryMuscles, [filter.muscle]),
          arrayContains(exercises.secondaryMuscles, [filter.muscle]),
        )!,
      );
    if (filter.movement) filters.push(arrayContains(exercises.movements, [filter.movement]));
    if (filter.equipment) filters.push(arrayContains(exercises.equipment, [filter.equipment]));

    const rows = await this.db.query.exercises.findMany({
      where: and(...filters),
      with: { translations: true },
      orderBy: asc(exercises.slug),
    });
    return rows.map(toExercise);
  }

  async byIds(ids: readonly Id[]): Promise<Exercise[]> {
    const rows = await this.db.query.exercises.findMany({
      where: inArray(exercises.id, [...ids]),
      with: { translations: true },
    });
    return rows.map(toExercise);
  }

  async listShared(): Promise<Exercise[]> {
    const rows = await this.db.query.exercises.findMany({
      where: isNull(exercises.ownerId),
      with: { translations: true },
      orderBy: asc(exercises.slug),
    });
    return rows.map(toExercise);
  }

  async findShared(id: Id): Promise<Exercise | null> {
    const row = await this.db.query.exercises.findFirst({
      where: and(eq(exercises.id, id), isNull(exercises.ownerId)),
      with: { translations: true },
    });
    return row ? toExercise(row) : null;
  }

  async slugTaken(slug: string): Promise<boolean> {
    const row = await this.db.query.exercises.findFirst({
      where: eq(exercises.slug, slug),
      columns: { id: true },
    });
    return row !== undefined;
  }

  async existing(ids: readonly Id[]): Promise<Set<Id>> {
    if (ids.length === 0) return new Set();
    const rows = await this.db
      .select({ id: exercises.id })
      .from(exercises)
      .where(inArray(exercises.id, [...new Set(ids)]));
    return new Set(rows.map((r) => r.id));
  }

  create(draft: ExerciseDraft): Promise<Id> {
    return this.db.transaction(async (tx) => {
      const { translations, ...fields } = draft;
      const [row] = await tx.insert(exercises).values(fields).returning({ id: exercises.id });
      const rows = cleanTranslations(translations);
      if (rows.length)
        await tx
          .insert(exerciseTranslations)
          .values(rows.map((t) => ({ ...t, exerciseId: row.id })));
      return row.id;
    });
  }

  async replace(id: Id, draft: Omit<ExerciseDraft, 'slug'>): Promise<void> {
    await this.db.transaction(async (tx) => {
      const { translations, ...fields } = draft;
      // updatedAt past importedAt: the import leaves this exercise as the admin made it (024).
      await tx
        .update(exercises)
        .set({ ...fields, updatedAt: new Date() })
        .where(eq(exercises.id, id));
      await tx.delete(exerciseTranslations).where(eq(exerciseTranslations.exerciseId, id));
      const rows = cleanTranslations(translations);
      if (rows.length)
        await tx.insert(exerciseTranslations).values(rows.map((t) => ({ ...t, exerciseId: id })));
    });
  }

  async usage(id: Id, locale: Locale): Promise<ExerciseUsage> {
    const slots = await this.db
      .selectDistinct({ programId: programSessions.programId })
      .from(sessionExercises)
      .innerJoin(programSessions, eq(programSessions.id, sessionExercises.sessionId))
      .where(
        or(
          eq(sessionExercises.exerciseId, id),
          arrayContains(sessionExercises.alternativeIds, [id]),
        ),
      );
    const used = slots.length
      ? await this.db.query.programs.findMany({
          where: inArray(
            programs.id,
            slots.map((s) => s.programId),
          ),
          with: { translations: true },
          orderBy: asc(programs.slug),
        })
      : [];
    const [logged] = await this.db
      .select({ n: count() })
      .from(setLogs)
      .where(eq(setLogs.exerciseId, id));
    return {
      programs: used.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: pickTranslation(p.translations, locale)?.name ?? p.slug,
      })),
      loggedSets: logged.n,
    };
  }

  async delete(id: Id): Promise<void> {
    await this.db.delete(exercises).where(eq(exercises.id, id));
  }
}
