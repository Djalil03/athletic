import { Global, Inject, Injectable, Module } from '@nestjs/common';
import { and, eq, ne } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { userPrograms } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import { PROGRAM_RUNS, type ProgramRuns } from '../../catalog/index.js';

/** Catalog's ProgramRuns port (046), from the athlete's programme rows — running or ended. */
@Injectable()
export class DrizzleProgramRuns implements ProgramRuns {
  constructor(@Inject(DB) private readonly db: Db) {}

  async ranBy(userId: Id, programId: Id): Promise<boolean> {
    const row = await this.db.query.userPrograms.findFirst({
      where: and(
        eq(userPrograms.userId, userId),
        eq(userPrograms.programId, programId),
        // The library row of «мои тренировки» is no run of a programme.
        ne(userPrograms.status, 'library'),
      ),
      columns: { id: true },
    });
    return Boolean(row);
  }
}

/**
 * Global, so the catalog can inject the port without importing training — training already
 * depends on the catalog (CatalogReader), and the other way round would be a cycle.
 */
@Global()
@Module({
  providers: [{ provide: PROGRAM_RUNS, useClass: DrizzleProgramRuns }],
  exports: [PROGRAM_RUNS],
})
export class ProgramRunsModule {}
