import { KCAL_PER_G, KCAL_TOLERANCE } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import { eq, inArray, sql, type SQL } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { assertUnchanged } from '../../../shared/db/optimistic-lock.js';
import { foodEntries, foods, foodTranslations } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import type { AdminFoodFilter, AdminFoodInput } from '../domain/admin-food.js';
import type { Food, FoodTranslation } from '../domain/food.js';
import type { AdminFoodRepository } from '../domain/ports.js';
import { toFood } from './drizzle-food.repository.js';

@Injectable()
export class DrizzleAdminFoodRepository implements AdminFoodRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** By the Russian name; the Open Food Facts set is large, so a page at a time with a total. */
  async list(f: AdminFoodFilter): Promise<{ foods: Food[]; more: boolean; total: number }> {
    const filters: SQL[] = [sql`true`];
    const text = f.query?.trim();
    if (text) {
      const like = `%${text
        .toLocaleLowerCase()
        .replace(/ё/g, 'е')
        .replace(/[%_\\]/g, '\\$&')}%`;
      filters.push(sql`(
        f.barcode = ${text} or f.slug = ${text}
        or exists (select 1 from food_translations t where t.food_id = f.id
          and (exercise_search_text(t.name) like ${like}
            or exercise_search_text(t.aliases) like ${like})))`);
    }
    if (f.type) filters.push(sql`f.type = ${f.type}`);
    if (f.source) filters.push(sql`f.source = ${f.source}`);
    const ofLocale = f.locale ? sql`and t.locale = ${f.locale}` : sql``;
    if (f.status === 'machine')
      filters.push(sql`exists (select 1 from food_translations t
        where t.food_id = f.id and t.status = 'machine' ${ofLocale})`);
    if (f.status === 'reviewed')
      filters.push(sql`not exists (select 1 from food_translations t
        where t.food_id = f.id and t.status = 'machine' ${ofLocale})`);
    // core kcalMismatch, in SQL so the filter pages like the rest.
    if (f.mismatch)
      filters.push(sql`abs(${KCAL_PER_G.protein} * f.protein + ${KCAL_PER_G.carbs} * f.carbs
        + ${KCAL_PER_G.fat} * f.fat - f.kcal)
        > greatest(${KCAL_TOLERANCE.absolute}::real, f.kcal * ${KCAL_TOLERANCE.share})`);

    const rows = await this.db.execute<{ id: Id; total: number }>(sql`
      select f.id, (count(*) over ())::int as total
      from foods f
      left join food_translations tr on tr.food_id = f.id and tr.locale = 'ru'
      where ${sql.join(filters, sql` and `)}
      order by coalesce(tr.name, f.slug, '') asc, f.id
      offset ${f.offset} limit ${f.limit + 1}`);
    const page = rows.rows.slice(0, f.limit).map((r) => r.id);
    const byId = new Map((await this.byIds(page)).map((x) => [x.id, x]));
    return {
      // Deleted between the two reads (another request): not on the page, no crash (task 058).
      foods: page.flatMap((id) => byId.get(id) ?? []),
      more: rows.rows.length > f.limit,
      total: rows.rows[0]?.total ?? 0,
    };
  }

  async find(id: Id): Promise<Food | null> {
    const row = await this.db.query.foods.findFirst({
      where: eq(foods.id, id),
      with: { translations: true },
    });
    return row ? toFood(row) : null;
  }

  async create(input: AdminFoodInput): Promise<Id> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(foods)
        .values({ ...values(input), source: 'athletic' })
        .returning({ id: foods.id });
      await this.writeTranslations(tx, row.id, input.translations);
      return row.id;
    });
  }

  async replace(id: Id, input: AdminFoodInput, expected?: Date): Promise<void> {
    await this.db.transaction(async (tx) => {
      await assertUnchanged(tx, foods, foods, id, expected);
      await tx
        .update(foods)
        .set({ ...values(input), updatedAt: new Date() })
        .where(eq(foods.id, id));
      await tx.delete(foodTranslations).where(eq(foodTranslations.foodId, id));
      await this.writeTranslations(tx, id, input.translations);
    });
  }

  async setTranslation(id: Id, t: FoodTranslation): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .insert(foodTranslations)
        .values({ foodId: id, ...t })
        .onConflictDoUpdate({
          target: [foodTranslations.foodId, foodTranslations.locale],
          set: { name: t.name, aliases: t.aliases, status: t.status },
        });
      await tx.update(foods).set({ updatedAt: new Date() }).where(eq(foods.id, id));
    });
  }

  async delete(id: Id): Promise<void> {
    await this.db.delete(foods).where(eq(foods.id, id));
  }

  async publish(id: Id): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .update(foods)
        .set({ source: 'athletic', ownerId: null, updatedAt: new Date() })
        .where(eq(foods.id, id));
      await tx
        .update(foodTranslations)
        .set({ status: 'machine' })
        .where(eq(foodTranslations.foodId, id));
    });
  }

  async entries(id: Id): Promise<number> {
    const [row] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(foodEntries)
      .where(eq(foodEntries.foodId, id));
    return row?.n ?? 0;
  }

  private async byIds(ids: readonly Id[]): Promise<Food[]> {
    if (!ids.length) return [];
    const rows = await this.db.query.foods.findMany({
      where: inArray(foods.id, [...ids]),
      with: { translations: true },
    });
    return rows.map(toFood);
  }

  private async writeTranslations(
    tx: Pick<Db, 'insert'>,
    foodId: Id,
    translations: readonly FoodTranslation[],
  ) {
    if (translations.length)
      await tx.insert(foodTranslations).values(translations.map((t) => ({ foodId, ...t })));
  }
}

const values = (i: AdminFoodInput) => ({
  type: i.type,
  kcal: i.kcal,
  protein: i.protein,
  fat: i.fat,
  carbs: i.carbs,
  measures: i.measures,
  hidden: i.hidden,
});
