import type { DefaultMeal, MeasureKey, Nutrients } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { foodEntries, meals } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import { defaultMeals, type FoodEntry, type Meal, type MealsPlan } from '../domain/diary.js';
import type { DiaryRepository } from '../domain/ports.js';

type EntryRow = typeof foodEntries.$inferSelect;

const toEntry = (r: EntryRow): FoodEntry => ({
  id: r.id,
  date: r.date,
  mealId: r.mealId,
  foodId: r.foodId,
  grams: r.grams,
  measureKey: r.measureKey as MeasureKey | null,
  measureAmount: r.measureAmount,
  nutrients: { kcal: r.kcal, protein: r.protein, fat: r.fat, carbs: r.carbs },
  clientId: r.clientId,
  copiedFrom: r.copiedFrom,
});

const toMeal = (r: typeof meals.$inferSelect): Meal => ({
  id: r.id,
  key: r.key as DefaultMeal | null,
  name: r.name,
  position: r.position,
  hidden: r.hidden,
});

@Injectable()
export class DrizzleDiaryRepository implements DiaryRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async meals(userId: Id): Promise<Meal[]> {
    const read = () =>
      this.db.query.meals.findMany({
        where: eq(meals.userId, userId),
        orderBy: [asc(meals.position), asc(meals.createdAt)],
      });
    let rows = await read();
    if (!rows.length) {
      // Two first requests at once: the unique (user_id, key) keeps the defaults single.
      await this.db
        .insert(meals)
        .values(defaultMeals().map((m) => ({ ...m, userId })))
        .onConflictDoNothing();
      rows = await read();
    }
    return rows.map(toMeal);
  }

  async saveMeals(userId: Id, plan: MealsPlan): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const [position, m] of plan.shown.entries()) {
        if (m.id)
          await tx
            .update(meals)
            .set({ name: m.name, position, hidden: false })
            .where(and(eq(meals.id, m.id), eq(meals.userId, userId)));
        else await tx.insert(meals).values({ userId, key: null, name: m.name, position });
      }
      if (!plan.removed.length) return;
      const used = new Set(
        (
          await tx
            .selectDistinct({ mealId: foodEntries.mealId })
            .from(foodEntries)
            .where(inArray(foodEntries.mealId, plan.removed))
        ).map((r) => r.mealId),
      );
      const hide = plan.removed.filter((id) => used.has(id));
      const drop = plan.removed.filter((id) => !used.has(id));
      // Hidden ones go after the shown ones, keeping their order among themselves.
      if (hide.length)
        await tx
          .update(meals)
          .set({ hidden: true, position: sql`${plan.shown.length} + ${meals.position}` })
          .where(inArray(meals.id, hide));
      if (drop.length) await tx.delete(meals).where(inArray(meals.id, drop));
    });
  }

  async entriesOn(userId: Id, date: string): Promise<FoodEntry[]> {
    const rows = await this.db.query.foodEntries.findMany({
      where: and(eq(foodEntries.userId, userId), eq(foodEntries.date, date)),
      orderBy: [asc(foodEntries.createdAt), asc(foodEntries.id)],
    });
    return rows.map(toEntry);
  }

  async mealEntriesSince(userId: Id, mealId: Id, from: string): Promise<FoodEntry[]> {
    const rows = await this.db.query.foodEntries.findMany({
      where: and(
        eq(foodEntries.userId, userId),
        eq(foodEntries.mealId, mealId),
        gte(foodEntries.date, from),
      ),
      orderBy: [desc(foodEntries.date), desc(foodEntries.createdAt), desc(foodEntries.id)],
    });
    return rows.map(toEntry);
  }

  async latestEntries(userId: Id, foodIds: readonly Id[]): Promise<Map<Id, FoodEntry>> {
    const latest = new Map<Id, FoodEntry>();
    if (foodIds.length === 0) return latest;
    const rows = await this.db
      .selectDistinctOn([foodEntries.foodId])
      .from(foodEntries)
      .where(and(eq(foodEntries.userId, userId), inArray(foodEntries.foodId, [...foodIds])))
      .orderBy(foodEntries.foodId, desc(foodEntries.date), desc(foodEntries.createdAt));
    for (const r of rows) latest.set(r.foodId, toEntry(r));
    return latest;
  }

  async topFoods(userId: Id, from: string, limit: number): Promise<Id[]> {
    const rows = await this.db
      .select({ foodId: foodEntries.foodId })
      .from(foodEntries)
      .where(and(eq(foodEntries.userId, userId), gte(foodEntries.date, from)))
      .groupBy(foodEntries.foodId)
      .orderBy(desc(sql`count(*)`), desc(sql`max(${foodEntries.date})`))
      .limit(limit);
    return rows.map((r) => r.foodId);
  }

  async entry(userId: Id, id: Id): Promise<FoodEntry | null> {
    const row = await this.db.query.foodEntries.findFirst({
      where: and(eq(foodEntries.id, id), eq(foodEntries.userId, userId)),
    });
    return row ? toEntry(row) : null;
  }

  async addEntry(
    userId: Id,
    e: Omit<FoodEntry, 'id'>,
  ): Promise<{ entry: FoodEntry; created: boolean }> {
    const [row] = await this.db
      .insert(foodEntries)
      .values({ userId, ...columns(e), date: e.date, foodId: e.foodId, clientId: e.clientId })
      .onConflictDoNothing({ target: [foodEntries.userId, foodEntries.clientId] })
      .returning();
    if (row) return { entry: toEntry(row), created: true };
    const earlier = await this.db.query.foodEntries.findFirst({
      where: and(eq(foodEntries.userId, userId), eq(foodEntries.clientId, e.clientId)),
    });
    return { entry: toEntry(earlier!), created: false };
  }

  async updateEntry(
    id: Id,
    e: Omit<FoodEntry, 'id' | 'date' | 'foodId' | 'clientId' | 'copiedFrom'>,
  ): Promise<void> {
    await this.db.update(foodEntries).set(columns(e)).where(eq(foodEntries.id, id));
  }

  async deleteEntry(id: Id): Promise<void> {
    await this.db.delete(foodEntries).where(eq(foodEntries.id, id));
  }

  /** One insert … select: a copy remembers its source, so a second copy finds it there. */
  async copyDay(userId: Id, from: string, to: string, mealId: Id | null): Promise<number> {
    const rows = await this.db.execute<{ id: Id }>(sql`
      insert into food_entries
        (user_id, date, meal_id, food_id, grams, measure_key, measure_amount,
         kcal, protein, fat, carbs, client_id, copied_from, created_at)
      select user_id, ${to}::date, meal_id, food_id, grams, measure_key, measure_amount,
        kcal, protein, fat, carbs, gen_random_uuid(), id,
        -- One statement has one now(): a microsecond apart keeps the source's order.
        now() + (row_number() over (order by created_at, id)) * interval '1 microsecond'
      from food_entries
      where user_id = ${userId} and date = ${from}::date
        ${mealId ? sql`and meal_id = ${mealId}` : sql``}
      order by created_at, id
      on conflict (user_id, date, copied_from) do nothing
      returning id`);
    return rows.rows.length;
  }

  async history(
    userId: Id,
    from: string,
    to: string,
  ): Promise<{ date: string; total: Nutrients }[]> {
    const rows = await this.db.execute<{
      date: string;
      kcal: number;
      protein: number;
      fat: number;
      carbs: number;
    }>(sql`
      select to_char(date, 'YYYY-MM-DD') as date,
        sum(kcal)::float8 as kcal, sum(protein)::float8 as protein,
        sum(fat)::float8 as fat, sum(carbs)::float8 as carbs
      from food_entries
      where user_id = ${userId} and date between ${from}::date and ${to}::date
      group by date
      order by date`);
    return rows.rows.map((r) => ({
      date: r.date,
      total: { kcal: r.kcal, protein: r.protein, fat: r.fat, carbs: r.carbs },
    }));
  }

  async foodUsed(foodId: Id): Promise<boolean> {
    const row = await this.db.query.foodEntries.findFirst({
      where: eq(foodEntries.foodId, foodId),
      columns: { id: true },
    });
    return Boolean(row);
  }
}

const columns = (e: Omit<FoodEntry, 'id' | 'date' | 'foodId' | 'clientId' | 'copiedFrom'>) => ({
  mealId: e.mealId,
  grams: e.grams,
  measureKey: e.measureKey,
  measureAmount: e.measureAmount,
  kcal: e.nutrients.kcal,
  protein: e.nutrients.protein,
  fat: e.nutrients.fat,
  carbs: e.nutrients.carbs,
});
