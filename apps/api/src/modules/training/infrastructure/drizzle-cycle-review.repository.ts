import { and, asc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import type { DbOrTx } from '../../../shared/db/client.js';
import { cycleReviews } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import type { CycleReview, CycleReviewReason, NewCycleReview } from '../domain/cycle-review.js';
import type { CycleReviewRepository } from '../domain/repositories.js';

const toReview = (r: typeof cycleReviews.$inferSelect): CycleReview => ({
  id: r.id,
  userProgramId: r.userProgramId,
  block: r.block,
  exerciseId: r.exerciseId,
  sessionExerciseId: r.sessionExerciseId,
  facts: r.facts,
  recommended: r.recommended,
  reason: r.reason as CycleReviewReason,
  options: r.options,
  chosen: r.chosen,
  decidedBy: r.decidedBy,
  oneRepMaxBefore: r.oneRepMaxBefore,
  oneRepMaxAfter: r.oneRepMaxAfter,
  decidedAt: r.decidedAt,
});

export class DrizzleCycleReviewRepository implements CycleReviewRepository {
  constructor(private readonly db: DbOrTx) {}

  async pending(userProgramId: Id): Promise<CycleReview[]> {
    const rows = await this.db
      .select()
      .from(cycleReviews)
      .where(and(eq(cycleReviews.userProgramId, userProgramId), isNull(cycleReviews.decidedBy)))
      .orderBy(asc(cycleReviews.block), asc(cycleReviews.createdAt));
    return rows.map(toReview);
  }

  async decided(userProgramId: Id): Promise<CycleReview[]> {
    const rows = await this.db
      .select()
      .from(cycleReviews)
      .where(and(eq(cycleReviews.userProgramId, userProgramId), isNotNull(cycleReviews.decidedBy)))
      .orderBy(asc(cycleReviews.block));
    return rows.map(toReview);
  }

  async insert(reviews: readonly NewCycleReview[]): Promise<void> {
    if (reviews.length === 0) return;
    // The unique (programme, block, exercise) index: a block is reviewed once.
    await this.db
      .insert(cycleReviews)
      .values([...reviews])
      .onConflictDoNothing();
  }

  async decide(
    id: Id,
    decision: { chosen: number; by: 'user' | 'auto'; oneRepMaxAfter: number | null },
  ): Promise<void> {
    await this.db
      .update(cycleReviews)
      .set({
        chosen: decision.chosen,
        decidedBy: decision.by,
        oneRepMaxAfter: decision.oneRepMaxAfter,
        decidedAt: new Date(),
      })
      .where(eq(cycleReviews.id, id));
  }

  async closePending(userProgramId: Id): Promise<number> {
    const closed = await this.db
      .update(cycleReviews)
      // Keep: an auto decision changes no weight, so the 1RM after is the 1RM before.
      .set({
        chosen: 0,
        decidedBy: 'auto',
        decidedAt: new Date(),
        oneRepMaxAfter: sql`${cycleReviews.oneRepMaxBefore}`,
      })
      .where(and(eq(cycleReviews.userProgramId, userProgramId), isNull(cycleReviews.decidedBy)))
      .returning({ id: cycleReviews.id });
    return closed.length;
  }
}
