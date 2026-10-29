import { Inject, Injectable } from '@nestjs/common';
import { asc, inArray, sql } from 'drizzle-orm';
import type { Db } from '../../../../shared/db/client.js';
import { DB } from '../../../../shared/db/db.module.js';
import { aiCounters } from '../../../../shared/db/schema.js';
import type { Id } from '../../../../shared/kernel/index.js';
import type { AiLimits } from '../../domain/ports.js';

/** SPEC app-v2 decision 5: 30 readings a day per user, 25 a minute for everyone. */
export const AI_LIMITS_SETTINGS = { perUserDay: 30, globalMinute: 25 } as const;

/** Old rows go at most this often (task 058): a mark in the process is enough. */
const CLEAN_EVERY_MS = 3_600_000;

/**
 * The counters in the database (task 055), so every server process sees the same. Both rows are
 * locked in one transaction (in the order of their keys), checked, then both spent — or neither
 * (task 058): parallel readings cannot slip past a limit, a refusal by one spends nothing.
 */
@Injectable()
export class DrizzleAiLimits implements AiLimits {
  private cleanedAt = 0;

  constructor(@Inject(DB) private readonly db: Db) {}

  async take(userId: Id, day: string, minute: string): Promise<boolean> {
    await this.cleanUp();
    const user = `user:${userId}:${day}`;
    const global = `global:${minute}`;
    const keys = [global, user].sort();
    return this.db.transaction(async (tx) => {
      await tx
        .insert(aiCounters)
        .values(keys.map((key) => ({ key, count: 0 })))
        .onConflictDoNothing();
      const rows = await tx
        .select({ key: aiCounters.key, count: aiCounters.count })
        .from(aiCounters)
        .where(inArray(aiCounters.key, keys))
        .orderBy(asc(aiCounters.key))
        .for('update');
      const count = (key: string) => rows.find((r) => r.key === key)?.count ?? 0;
      if (
        count(user) >= AI_LIMITS_SETTINGS.perUserDay ||
        count(global) >= AI_LIMITS_SETTINGS.globalMinute
      )
        return false;
      await tx
        .update(aiCounters)
        .set({ count: sql`${aiCounters.count} + 1` })
        .where(inArray(aiCounters.key, keys));
      return true;
    });
  }

  private async cleanUp() {
    if (Date.now() - this.cleanedAt < CLEAN_EVERY_MS) return;
    this.cleanedAt = Date.now();
    await this.db
      .delete(aiCounters)
      .where(sql`${aiCounters.createdAt} < now() - interval '2 days'`);
  }
}
