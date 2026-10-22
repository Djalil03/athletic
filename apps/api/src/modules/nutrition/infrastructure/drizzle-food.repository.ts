import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { foods, foodTranslations } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import {
  FOOD_SEARCH_SETTINGS,
  type Food,
  type FoodSearch,
  type OwnFoodInput,
} from '../domain/food.js';
import type { OffProduct } from '../domain/off-product.js';
import type { FoodRepository, OffSaveCount } from '../domain/ports.js';

type Row = typeof foods.$inferSelect & { translations: (typeof foodTranslations.$inferSelect)[] };

const toFood = (r: Row): Food => ({
  id: r.id,
  type: r.type,
  source: r.source,
  ownerId: r.ownerId,
  barcode: r.barcode,
  brand: r.brand,
  kcal: r.kcal,
  protein: r.protein,
  fat: r.fat,
  carbs: r.carbs,
  measures: r.measures,
  hidden: r.hidden,
  translations: r.translations.map((t) => ({
    locale: t.locale,
    name: t.name,
    aliases: t.aliases,
    status: t.status,
  })),
});

@Injectable()
export class DrizzleFoodRepository implements FoodRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  /**
   * One query ranks the page; the foods are loaded after it. The match goes through the trigram
   * indexes (`%`, `<%`), so it stays fast with the Open Food Facts rows (041): the word
   * similarity threshold is lowered to ours for this transaction only.
   */
  async search(
    userId: Id,
    locale: Locale,
    q: FoodSearch,
  ): Promise<{ foods: Food[]; more: boolean }> {
    const text = q.query?.trim() ? q.query.trim() : null;
    const filters: SQL[] = [sql`(f.owner_id is null or f.owner_id = ${userId})`, sql`not f.hidden`];
    if (q.type) filters.push(sql`f.type = ${q.type}`);
    // Without a text the list is mine and our base; the Open Food Facts set is only searched.
    if (!text) filters.push(sql`f.source <> 'off'`);

    const term = sql`exercise_search_text(${text}::text)`;
    const scored = text
      ? sql`
        select t.food_id,
          max(greatest(
            similarity(exercise_search_text(t.name), ${term}),
            word_similarity(${term}, exercise_search_text(t.name)),
            similarity(exercise_search_text(t.aliases), ${term}),
            word_similarity(${term}, exercise_search_text(t.aliases))
          )) as sim,
          bool_or(
            exercise_search_text(t.name) = ${term}
            or exists (select 1 from unnest(t.aliases) a where exercise_search_text(a) = ${term})
          ) as exact
        from food_translations t
        where t.locale in (${locale}, 'ru', 'en')
          and (exercise_search_text(t.name) % ${term}
            or ${term} <% exercise_search_text(t.name)
            or exercise_search_text(t.aliases) % ${term}
            or ${term} <% exercise_search_text(t.aliases))
        group by t.food_id`
      : sql`select null::uuid as food_id, 0::real as sim, false as exact where false`;

    const rows = await this.db.transaction(async (tx) => {
      const threshold = String(FOOD_SEARCH_SETTINGS.similarity);
      await tx.execute(sql`
        select set_config('pg_trgm.similarity_threshold', ${threshold}, true),
          set_config('pg_trgm.word_similarity_threshold', ${threshold}, true)`);
      return tx.execute<{ id: Id }>(sql`
        with scored as (${scored})
        select f.id
        from foods f
        ${text ? sql`join` : sql`left join`} scored s on s.food_id = f.id
        left join food_translations tl on tl.food_id = f.id and tl.locale = ${locale}
        left join food_translations tr on tr.food_id = f.id and tr.locale = 'ru'
        where ${sql.join(filters, sql` and `)}
        order by
          (f.owner_id is not null) desc,
          (f.source = 'athletic') desc,
          coalesce(s.exact, false) desc,
          (coalesce(tl.status, tr.status) = 'reviewed') desc,
          coalesce(s.sim, 0) desc,
          coalesce(tl.name, tr.name) asc,
          f.id
        offset ${q.offset} limit ${q.limit + 1}`);
    });

    const page = rows.rows.slice(0, q.limit).map((r) => r.id);
    const byId = new Map((await this.byIds(page)).map((f) => [f.id, f]));
    return { foods: page.map((id) => byId.get(id)!), more: rows.rows.length > q.limit };
  }

  async findVisible(userId: Id, id: Id): Promise<Food | null> {
    const row = await this.db.query.foods.findFirst({
      where: and(
        eq(foods.id, id),
        eq(foods.hidden, false),
        or(isNull(foods.ownerId), eq(foods.ownerId, userId)),
      ),
      with: { translations: true },
    });
    return row ? toFood(row) : null;
  }

  async findOwn(userId: Id, id: Id): Promise<Food | null> {
    const row = await this.db.query.foods.findFirst({
      where: and(eq(foods.id, id), eq(foods.ownerId, userId), eq(foods.hidden, false)),
      with: { translations: true },
    });
    return row ? toFood(row) : null;
  }

  async createOwn(userId: Id, locale: Locale, input: OwnFoodInput): Promise<Id> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(foods)
        .values({
          type: 'product',
          source: 'user',
          ownerId: userId,
          kcal: input.kcal,
          protein: input.protein,
          fat: input.fat,
          carbs: input.carbs,
          measures: input.measures,
        })
        .returning({ id: foods.id });
      await tx.insert(foodTranslations).values({ foodId: row.id, locale, name: input.name });
      return row.id;
    });
  }

  async updateOwn(id: Id, locale: Locale, input: OwnFoodInput): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .update(foods)
        .set({
          kcal: input.kcal,
          protein: input.protein,
          fat: input.fat,
          carbs: input.carbs,
          measures: input.measures,
          updatedAt: new Date(),
        })
        .where(eq(foods.id, id));
      await tx.delete(foodTranslations).where(eq(foodTranslations.foodId, id));
      await tx.insert(foodTranslations).values({ foodId: id, locale, name: input.name });
    });
  }

  async deleteOwn(id: Id): Promise<void> {
    await this.db.delete(foods).where(eq(foods.id, id));
  }

  async findByBarcode(barcode: string): Promise<Food | null> {
    const row = await this.db.query.foods.findFirst({
      where: and(eq(foods.barcode, barcode), isNull(foods.ownerId), eq(foods.hidden, false)),
      with: { translations: true },
    });
    return row ? toFood(row) : null;
  }

  /**
   * One insert … on conflict per batch. A row is updated only while it is an Open Food Facts one
   * nobody edited since its import (updated_at ≤ imported_at); `xmax = 0` tells a new row.
   */
  async saveOff(products: readonly OffProduct[], at: Date): Promise<OffSaveCount> {
    // A barcode twice in one batch cannot be upserted by one statement: the last line wins.
    const unique = new Map(products.map((p) => [p.barcode, p]));
    if (!unique.size) return { inserted: 0, updated: 0, kept: 0 };
    return this.db.transaction(async (tx) => {
      const rows = await tx
        .insert(foods)
        .values(
          [...unique.values()].map((p) => ({
            type: 'product' as const,
            source: 'off' as const,
            barcode: p.barcode,
            brand: p.brand,
            kcal: p.kcal,
            protein: p.protein,
            fat: p.fat,
            carbs: p.carbs,
            measures: p.measures,
            importedAt: at,
            updatedAt: at,
          })),
        )
        .onConflictDoUpdate({
          target: foods.barcode,
          set: {
            brand: sql`excluded.brand`,
            kcal: sql`excluded.kcal`,
            protein: sql`excluded.protein`,
            fat: sql`excluded.fat`,
            carbs: sql`excluded.carbs`,
            measures: sql`excluded.measures`,
            importedAt: at,
            updatedAt: at,
          },
          setWhere: sql`${foods.source} = 'off' and ${foods.updatedAt} <= ${foods.importedAt}`,
        })
        .returning({
          id: foods.id,
          barcode: foods.barcode,
          inserted: sql<boolean>`(xmax = 0)`,
        });
      const names = rows.flatMap((r) =>
        Object.entries(unique.get(r.barcode!)!.names).map(([locale, name]) => ({
          foodId: r.id,
          locale: locale as Locale,
          name,
        })),
      );
      if (names.length)
        await tx
          .insert(foodTranslations)
          .values(names)
          .onConflictDoUpdate({
            target: [foodTranslations.foodId, foodTranslations.locale],
            set: { name: sql`excluded.name` },
          });
      const inserted = rows.filter((r) => r.inserted).length;
      return { inserted, updated: rows.length - inserted, kept: unique.size - rows.length };
    });
  }

  private async byIds(ids: readonly Id[]): Promise<Food[]> {
    if (!ids.length) return [];
    const rows = await this.db.query.foods.findMany({
      where: inArray(foods.id, [...ids]),
      with: { translations: true },
    });
    return rows.map(toFood);
  }
}
