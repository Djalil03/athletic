import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { Db } from './client.js';
import { DB } from './db.module.js';

/** The readiness check waits this long for `select 1` (task 059). */
export const PROBE_TIMEOUT_MS = 2000;

/** Whether the database answers now; never throws and never waits longer than the timeout. */
@Injectable()
export class DatabaseProbe {
  constructor(@Inject(DB) private readonly db: Db) {}

  async answers(): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), PROBE_TIMEOUT_MS);
    });
    const query = this.db.execute(sql`select 1`).then(
      () => true,
      () => false,
    );
    try {
      return await Promise.race([query, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}
