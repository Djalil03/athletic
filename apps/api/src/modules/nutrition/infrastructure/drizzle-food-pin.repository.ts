import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { foodPins } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import type { FoodPin } from '../domain/frequent.js';
import type { FoodPinRepository } from '../domain/ports.js';

const toPin = (r: typeof foodPins.$inferSelect): FoodPin => ({
  id: r.id,
  mealId: r.mealId,
  foodId: r.foodId,
  position: r.position,
});

@Injectable()
export class DrizzleFoodPinRepository implements FoodPinRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async pins(userId: Id, mealId: Id): Promise<FoodPin[]> {
    const rows = await this.db.query.foodPins.findMany({
      where: and(eq(foodPins.userId, userId), eq(foodPins.mealId, mealId)),
      orderBy: [asc(foodPins.position), asc(foodPins.createdAt)],
    });
    return rows.map(toPin);
  }

  async add(userId: Id, mealId: Id, foodId: Id): Promise<FoodPin> {
    const [row] = await this.db
      .insert(foodPins)
      .values({
        userId,
        mealId,
        foodId,
        // At the end of the meal's pins.
        position: sql`(select coalesce(max(${foodPins.position}) + 1, 0) from ${foodPins}
          where ${foodPins.userId} = ${userId} and ${foodPins.mealId} = ${mealId})`,
      })
      .onConflictDoNothing({ target: [foodPins.userId, foodPins.mealId, foodPins.foodId] })
      .returning();
    if (row) return toPin(row);
    const there = await this.db.query.foodPins.findFirst({
      where: and(
        eq(foodPins.userId, userId),
        eq(foodPins.mealId, mealId),
        eq(foodPins.foodId, foodId),
      ),
    });
    return toPin(there!);
  }

  async remove(userId: Id, id: Id): Promise<boolean> {
    const gone = await this.db
      .delete(foodPins)
      .where(and(eq(foodPins.id, id), eq(foodPins.userId, userId)))
      .returning({ id: foodPins.id });
    return gone.length > 0;
  }
}
