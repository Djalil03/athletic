import { eq } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { ChangedMeanwhileError, type Id } from '../kernel/index.js';
import type { Tx } from './client.js';

/**
 * Locks the row and refuses when it changed since the form was opened (task 063). The comparison is
 * to the millisecond: that is what a JSON date carries. No expected date — no check (old clients,
 * scripts).
 */
export async function assertUnchanged(
  tx: Tx,
  table: PgTable,
  columns: { id: PgColumn; updatedAt: PgColumn },
  id: Id,
  expected: Date | undefined,
): Promise<void> {
  if (!expected) return;
  const [row] = await tx
    .select({ updatedAt: columns.updatedAt })
    .from(table)
    .where(eq(columns.id, id))
    .for('update');
  const at = row?.updatedAt as Date | undefined;
  if (at && Math.floor(at.getTime()) !== expected.getTime()) throw new ChangedMeanwhileError();
}
