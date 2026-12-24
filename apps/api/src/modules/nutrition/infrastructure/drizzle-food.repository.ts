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
import { MEAL_PARSE } from '../domain/meal-parse.js';
import type { OffProduct } from '../domain/off-product.js';
import type { FoodRepository, OffSaveCount } from '../domain/ports.js';

export type Row = typeof foods.$inferSelect & {
  translations: (typeof foodTranslations.$inferSelect)[];
};

export const toFood = (r: Row): Food => ({
  id: r.id,
  slug: r.slug,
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
  ingredients: r.ingredients,
  form: r.form,
  counterpartId: r.counterpartId,
  updatedAt: r.updatedAt,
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
  ): Promise<{ foods: Food[]; recent: Id[]; more: boolean }> {
    const text = q.query?.trim() ? q.query.trim() : null;
    const filters: SQL[] = [sql`(f.owner_id is null or f.owner_id = ${userId})`, sql`not f.hidden`];
    if (q.type) filters.push(sql`f.type = ${q.type}`);
    if (q.scope === 'recent') filters.push(sql`r.food_id is not null`);
    if (q.scope === 'mine') filters.push(sql`f.owner_id = ${userId}`);
    // Without a text the list is the recent ones, mine and our base; Open Food Facts is searched.
    if (!text) filters.push(sql`(f.source <> 'off' or r.food_id is not null)`);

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
      return tx.execute<{ id: Id; recent: boolean }>(sql`
        with scored as (${scored}),
        recent as (
          select e.food_id, max(e.date) as last
          from food_entries e
          where e.user_id = ${userId}
            and e.date >= current_date - ${FOOD_SEARCH_SETTINGS.recentDays}::int
          group by e.food_id
        )
        select f.id, (r.food_id is not null) as recent
        from foods f
        ${text ? sql`join` : sql`left join`} scored s on s.food_id = f.id
        left join recent r on r.food_id = f.id
        left join food_translations tl on tl.food_id = f.id and tl.locale = ${locale}
        left join food_translations tr on tr.food_id = f.id and tr.locale = 'ru'
        where ${sql.join(filters, sql` and `)}
        order by
          (r.food_id is not null) desc,
          (f.owner_id is not null) desc,
          coalesce(s.exact, false) desc,
          -- A good match of any source before a weak one of ours: «кефир» — every kefir, then «Зефир».
          (coalesce(s.sim, 0) >= ${sql.raw(String(FOOD_SEARCH_SETTINGS.goodMatch))}) desc,
          (f.source = 'athletic') desc,
          (coalesce(tl.status, tr.status) = 'reviewed') desc,
          coalesce(s.sim, 0) desc,
          r.last desc nulls last,
          coalesce(tl.name, tr.name) asc,
          f.id
        offset ${q.offset} limit ${q.limit + 1}`);
    });

    const page = rows.rows.slice(0, q.limit);
    const byId = new Map((await this.byIds(page.map((r) => r.id))).map((f) => [f.id, f]));
    return {
      // Deleted between the two reads (another request): not on the page, no crash (task 058).
      foods: page.flatMap((r) => byId.get(r.id) ?? []),
      recent: page.filter((r) => r.recent).map((r) => r.id),
      more: rows.rows.length > q.limit,
    };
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

  async findOwnEstimate(userId: Id, name: string): Promise<Food | null> {
    const rows = await this.db.execute<{ id: Id }>(sql`
      select f.id from foods f
      join food_translations t on t.food_id = f.id
      where f.owner_id = ${userId} and f.source = 'estimate' and not f.hidden
        and exercise_search_text(t.name) = exercise_search_text(${name}::text)
      order by f.created_at
      limit 1`);
    const id = rows.rows[0]?.id;
    return id ? this.findOwn(userId, id) : null;
  }

  async createOwn(userId: Id, locale: Locale, input: OwnFoodInput): Promise<Id> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(foods)
        .values({
          type: input.type ?? 'product',
          source: input.source ?? 'user',
          ownerId: userId,
          ingredients: input.ingredients ?? null,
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
          ...(input.source && { source: input.source }),
          updatedAt: new Date(),
        })
        .where(eq(foods.id, id));
      await tx.delete(foodTranslations).where(eq(foodTranslations.foodId, id));
      await tx.insert(foodTranslations).values({ foodId: id, locale, name: input.name });
    });
  }

  async hideOwn(id: Id): Promise<void> {
    await this.db
      .update(foods)
      .set({ hidden: true, updatedAt: new Date() })
      .where(eq(foods.id, id));
  }

  async deleteOwn(id: Id): Promise<void> {
    await this.db.delete(foods).where(eq(foods.id, id));
  }

  async bestMatch(
    userId: Id,
    locale: Locale,
    name: string,
  ): Promise<{ food: Food; similarity: number; exact: boolean } | null> {
    const term = sql`exercise_search_text(${name}::text)`;
    const good = sql.raw(String(MEAL_PARSE.matchSimilarity));
    const rows = await this.db.transaction(async (tx) => {
      // As the search does: the trigram operators at our threshold, for this transaction only.
      const threshold = String(FOOD_SEARCH_SETTINGS.similarity);
      await tx.execute(sql`
        select set_config('pg_trgm.similarity_threshold', ${threshold}, true),
          set_config('pg_trgm.word_similarity_threshold', ${threshold}, true)`);
      return tx.execute<{ id: Id; sim: number; exact: boolean }>(sql`
      with scored as (
      select f.id,
        max(greatest(
          similarity(exercise_search_text(t.name), ${term}),
          word_similarity(${term}, exercise_search_text(t.name))
        ))::float8 as name_sim,
        max(greatest(
          similarity(exercise_search_text(t.aliases), ${term}),
          word_similarity(${term}, exercise_search_text(t.aliases))
        ))::float8 as alias_sim,
        bool_or(
          exercise_search_text(t.name) = ${term}
          or exists (select 1 from unnest(t.aliases) a where exercise_search_text(a) = ${term})
        ) as exact,
        -- The first words alike (the thing itself, not its «варёная»): «картошка вареная» is not
        -- «Колбаса варёная», «курицей» is not «Гречка с курицей».
        max(greatest(
          similarity(split_part(exercise_search_text(t.name), ' ', 1), split_part(${term}, ' ', 1)),
          coalesce((select max(similarity(split_part(exercise_search_text(a), ' ', 1),
            split_part(${term}, ' ', 1))) from unnest(t.aliases) a), 0)
        ))::float8 as head,
        bool_or(f.owner_id is not null and f.source <> 'estimate') as own,
        bool_or(f.source = 'estimate') as estimate,
        bool_or(f.source = 'athletic') as ours
      from foods f
      join food_translations t on t.food_id = f.id and t.locale in (${locale}, 'ru')
      where (f.owner_id is null or f.owner_id = ${userId}) and not f.hidden
        and (exercise_search_text(t.name) % ${term}
          or ${term} <% exercise_search_text(t.name)
          or exercise_search_text(t.aliases) % ${term}
          or ${term} <% exercise_search_text(t.aliases))
      group by f.id),
      ranked as (select *, greatest(name_sim, alias_sim) as sim from scored)
      select id, sim, exact from ranked
      where head >= ${sql.raw(String(MEAL_PARSE.headSimilarity))}
        and (ours or own or estimate or sim >= ${sql.raw(String(MEAL_PARSE.offSimilarity))})
      -- Among the good matches: one's own, then our base (with its measures), then the same name
      -- said, then the closest — «кефир» is our «Кефир 1 %», not a bare Open Food Facts «Кефир».
      -- One's own «примерно» (058) only after our base: a guess does not beat a measured food.
      -- Equally close: the food whose alias says it (the author's own word for it) goes first, so
      -- the pick does not depend on the ids (task 060).
      order by (sim >= ${good}) desc, own desc, ours desc, estimate desc, exact desc, head desc,
        sim desc, (alias_sim > name_sim) desc, id
      limit 1`);
    });
    const best = rows.rows[0];
    if (!best) return null;
    const [food] = await this.byIds([best.id]);
    return food ? { food, similarity: Number(best.sim), exact: best.exact } : null;
  }

  async ideaBase(): Promise<Food[]> {
    const rows = await this.db.execute<{ id: Id }>(sql`
      select f.id from foods f
      join food_translations t on t.food_id = f.id and t.locale = 'ru' and t.status = 'reviewed'
      where f.source = 'athletic' and f.type = 'product' and not f.hidden
        -- Raw meat and fish are not a dinner idea (our slugs end in -raw).
        and coalesce(f.slug, '') not like '%-raw'
        and exists (select 1 from jsonb_array_elements(f.measures) m where (m->>'grams')::real >= 100)`);
    return this.byIds(rows.rows.map((r) => r.id));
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

  async byIds(ids: readonly Id[]): Promise<Food[]> {
    if (!ids.length) return [];
    const rows = await this.db.query.foods.findMany({
      where: inArray(foods.id, [...ids]),
      with: { translations: true },
    });
    return rows.map(toFood);
  }
}
