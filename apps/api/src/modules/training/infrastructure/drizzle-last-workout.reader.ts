import { Inject, Injectable } from '@nestjs/common';
import { inArray, max } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { workouts } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';

/**
 * The day of the last workout of each user: all the owner's list of users (task 064) may know of
 * the training. Nothing of what was done in it.
 */
@Injectable()
export class LastWorkoutDays {
  constructor(@Inject(DB) private readonly db: Db) {}

  async lastOn(userIds: Id[]): Promise<Map<Id, string>> {
    if (userIds.length === 0) return new Map();
    const rows = await this.db
      .select({ userId: workouts.userId, last: max(workouts.performedOn) })
      .from(workouts)
      .where(inArray(workouts.userId, userIds))
      .groupBy(workouts.userId);
    return new Map(rows.flatMap((r) => (r.last ? [[r.userId, r.last] as const] : [])));
  }
}
