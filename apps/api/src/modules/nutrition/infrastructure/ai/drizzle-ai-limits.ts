import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { Db } from '../../../../shared/db/client.js';
import { DB } from '../../../../shared/db/db.module.js';
import { aiCounters } from '../../../../shared/db/schema.js';
import type { Id } from '../../../../shared/kernel/index.js';
import type { AiLimits } from '../../domain/ports.js';

/** SPEC app-v2 decision 5: 30 readings a day per user, 25 a minute for everyone. */
export const AI_LIMITS_SETTINGS = { perUserDay: 30, globalMinute: 25 } as const;

/**
 * The counters in the database (task 055), so every server process sees the same: one upsert per
 * key returns the new count. Old rows go on the way.
 */
@Injectable()
export class DrizzleAiLimits implements AiLimits {
  constructor(@Inject(DB) private readonly db: Db) {}

  async take(userId: Id, day: string, minute: string): Promise<boolean> {
    await this.db
      .delete(aiCounters)
      .where(sql`${aiCounters.createdAt} < now() - interval '2 days'`);
    if ((await this.count(`user:${userId}:${day}`)) > AI_LIMITS_SETTINGS.perUserDay) return false;
    return (await this.count(`global:${minute}`)) <= AI_LIMITS_SETTINGS.globalMinute;
  }

  private async count(key: string): Promise<number> {
    const [row] = await this.db
      .insert(aiCounters)
      .values({ key, count: 1 })
      .onConflictDoUpdate({ target: aiCounters.key, set: { count: sql`${aiCounters.count} + 1` } })
      .returning({ count: aiCounters.count });
    return row?.count ?? 0;
  }
}
