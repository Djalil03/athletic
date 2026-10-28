import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { waterLogs } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import type { WaterRepository } from '../domain/ports.js';

@Injectable()
export class DrizzleWaterRepository implements WaterRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async glassesOn(userId: Id, date: string): Promise<number | null> {
    const [row] = await this.db
      .select({ glasses: waterLogs.glasses })
      .from(waterLogs)
      .where(and(eq(waterLogs.userId, userId), eq(waterLogs.date, date)));
    return row?.glasses ?? null;
  }

  async save(userId: Id, date: string, glasses: number): Promise<void> {
    await this.db
      .insert(waterLogs)
      .values({ userId, date, glasses })
      .onConflictDoUpdate({
        target: [waterLogs.userId, waterLogs.date],
        set: { glasses, updatedAt: new Date() },
      });
  }
}
