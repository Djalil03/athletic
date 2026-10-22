import type { INestApplication } from '@nestjs/common';
import { isNull } from 'drizzle-orm';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { exercises } from './shared/db/schema.js';

/**
 * Ids of the shared catalogue by slug. The catalogue API pages its ~900 exercises (task 025),
 * so the tests read them from the database instead of listing them.
 */
export async function exerciseIds(app: INestApplication): Promise<Record<string, string>> {
  const rows = await app
    .get<Db>(DB)
    .select({ slug: exercises.slug, id: exercises.id })
    .from(exercises)
    .where(isNull(exercises.ownerId));
  return Object.fromEntries(rows.map((r) => [r.slug, r.id]));
}
