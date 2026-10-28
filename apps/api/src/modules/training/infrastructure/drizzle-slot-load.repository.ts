import { and, eq } from 'drizzle-orm';
import type { DbOrTx } from '../../../shared/db/client.js';
import { userSlotLoads } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import type { SlotLoadRepository } from '../domain/repositories.js';
import type { SlotLoad } from '../domain/slot-load.js';

const toSlotLoad = (row: typeof userSlotLoads.$inferSelect): SlotLoad => ({
  slotId: row.slotId,
  exerciseId: row.exerciseId,
  load: row.load,
  failuresInRow: row.failuresInRow,
  pendingRollback: row.pendingRollback,
  workoutId: row.workoutId,
  previous: row.previous ?? null,
  rule: row.rule,
});

export class DrizzleSlotLoadRepository implements SlotLoadRepository {
  constructor(private readonly db: DbOrTx) {}

  async forProgram(userProgramId: Id): Promise<Map<Id, SlotLoad>> {
    const rows = await this.db
      .select()
      .from(userSlotLoads)
      .where(eq(userSlotLoads.userProgramId, userProgramId));
    return new Map(rows.map((r) => [r.slotId, toSlotLoad(r)]));
  }

  async find(userProgramId: Id, slotId: Id): Promise<SlotLoad | null> {
    const [row] = await this.db
      .select()
      .from(userSlotLoads)
      .where(and(eq(userSlotLoads.userProgramId, userProgramId), eq(userSlotLoads.slotId, slotId)));
    return row ? toSlotLoad(row) : null;
  }

  async save(userProgramId: Id, load: SlotLoad): Promise<void> {
    const values = {
      exerciseId: load.exerciseId,
      load: load.load,
      failuresInRow: load.failuresInRow,
      pendingRollback: load.pendingRollback,
      workoutId: load.workoutId,
      previous: load.previous,
      rule: load.rule,
      updatedAt: new Date(),
    };
    await this.db
      .insert(userSlotLoads)
      .values({ userProgramId, slotId: load.slotId, ...values })
      .onConflictDoUpdate({
        target: [userSlotLoads.userProgramId, userSlotLoads.slotId],
        set: values,
      });
  }

  async programOfWorkout(workoutId: Id): Promise<Id | null> {
    const [row] = await this.db
      .select({ userProgramId: userSlotLoads.userProgramId })
      .from(userSlotLoads)
      .where(eq(userSlotLoads.workoutId, workoutId))
      .limit(1);
    return row?.userProgramId ?? null;
  }

  async delete(userProgramId: Id, slotId: Id): Promise<void> {
    await this.db
      .delete(userSlotLoads)
      .where(and(eq(userSlotLoads.userProgramId, userProgramId), eq(userSlotLoads.slotId, slotId)));
  }
}
