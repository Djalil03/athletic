import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { ideaDismissals } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import type { IdeaDismissals } from '../domain/ports.js';

@Injectable()
export class DrizzleIdeaDismissals implements IdeaDismissals {
  constructor(@Inject(DB) private readonly db: Db) {}

  async dismissed(userId: Id, date: string): Promise<boolean> {
    const [row] = await this.db
      .select({ date: ideaDismissals.date })
      .from(ideaDismissals)
      .where(and(eq(ideaDismissals.userId, userId), eq(ideaDismissals.date, date)));
    return Boolean(row);
  }

  async dismiss(userId: Id, date: string): Promise<void> {
    await this.db.insert(ideaDismissals).values({ userId, date }).onConflictDoNothing();
  }
}
