import { Inject, Injectable } from '@nestjs/common';
import { and, arrayContains, asc, eq, inArray, isNull, or, type SQL } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { exercises } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import type { Exercise, ExerciseFilter } from '../domain/exercise.js';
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
  translations: r.translations,
});

@Injectable()
export class DrizzleExerciseRepository implements ExerciseRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async listVisible(userId: Id, filter: ExerciseFilter): Promise<Exercise[]> {
    const filters: SQL[] = [or(isNull(exercises.ownerId), eq(exercises.ownerId, userId))!];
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
}
