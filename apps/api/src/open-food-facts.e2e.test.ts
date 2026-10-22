/**
 * End-to-end: a food by barcode (task 041, SPEC nutrition 6) with the Open Food Facts API
 * replaced — one we have answers at once, an unknown one is asked for and kept, one without
 * nutrients is 404 with offFound, and the server asks at most 10 times a minute. Users and the
 * test barcodes are removed in afterAll. Needs a migrated database (DATABASE_URL); skipped
 * otherwise.
 */
import { randomInt, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { eq, inArray, like } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { OPEN_FOOD_FACTS_API, type OpenFoodFactsApi } from './modules/nutrition/domain/ports.js';
import { DrizzleFoodRepository } from './modules/nutrition/infrastructure/drizzle-food.repository.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { foods, users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
/** 13 digits that start with 99 (no real product does: restricted circulation): ours only. */
const prefix = `99${String(randomInt(1000, 9999))}`;
let next = 0;
const barcode = () => `${prefix}${String(next++).padStart(7, '0')}`;

describe.skipIf(!hasDb)('foods by barcode', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  let api: OpenFoodFactsApi;
  let auth: Record<string, string>;
  const created: string[] = [];

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
    api = app.get<OpenFoodFactsApi>(OPEN_FOOD_FACTS_API);
    const reg = await http
      .post('/api/auth/register')
      .send({ email: `e2e-off-${run}@example.com`, password: 'password123', displayName: 'off' })
      .expect(201);
    created.push(reg.body.user.id);
    auth = { authorization: `Bearer ${reg.body.accessToken}` };
  });

  afterAll(async () => {
    await db?.delete(foods).where(like(foods.barcode, `${prefix}%`));
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    await app?.close();
  });

  it('known, unknown with nutrients, without them, not there; the budget of 10 a minute', async () => {
    const product = vi.spyOn(api, 'product');

    // Imported: straight from the table, with the attribution.
    const known = barcode();
    await new DrizzleFoodRepository(db).saveOff(
      [
        {
          barcode: known,
          names: { ru: 'Кефир 2,5 %' },
          brand: 'Тест',
          kcal: 53,
          protein: 2.9,
          fat: 2.5,
          carbs: 4,
          measures: [{ key: 'pack', grams: 930 }],
        },
      ],
      new Date(),
    );
    const k = await http.get(`/api/foods/barcode/${known}`).set(auth).expect(200);
    expect(k.body).toMatchObject({
      name: 'Кефир 2,5 %',
      source: 'off',
      brand: 'Тест',
      measures: [{ key: 'pack', grams: 930 }],
      attribution: { name: 'Open Food Facts', license: 'ODbL' },
    });
    expect(product).not.toHaveBeenCalled();

    // Unknown, with nutrients: asked once, kept, then from the table.
    const fresh = barcode();
    product.mockResolvedValueOnce({
      code: fresh,
      product_name: 'Йогурт',
      brands: 'Тест',
      quantity: '125 g',
      'energy-kcal_100g': 70,
      proteins_100g: 4,
      fat_100g: 2.5,
      carbohydrates_100g: 8,
    });
    const f = await http.get(`/api/foods/barcode/${fresh}`).set(auth).expect(200);
    expect(f.body).toMatchObject({ name: 'Йогурт', kcal: 70, source: 'off' });
    expect(f.body.measures).toEqual([{ key: 'pack', grams: 125 }]);
    await http.get(`/api/foods/barcode/${fresh}`).set(auth).expect(200);
    expect(product).toHaveBeenCalledTimes(1);
    // …and found by the search too.
    const found = await http.get(`/api/foods?query=йогурт`).set(auth).expect(200);
    expect(found.body.items.map((i: { barcode: string }) => i.barcode)).toContain(fresh);

    // There, but without nutrients; not there at all.
    product.mockResolvedValueOnce({ code: '', product_name: 'Чипсы', brands: 'Тест' });
    const bare = await http.get(`/api/foods/barcode/${barcode()}`).set(auth).expect(404);
    expect(bare.body).toMatchObject({
      message: 'food_not_found',
      details: { offFound: true, name: 'Чипсы' },
    });
    product.mockResolvedValueOnce(null);
    const none = await http.get(`/api/foods/barcode/${barcode()}`).set(auth).expect(404);
    expect(none.body.details).toEqual({ offFound: false });
    // Open Food Facts not answering: try later.
    product.mockRejectedValueOnce(new Error('timeout'));
    await http.get(`/api/foods/barcode/${barcode()}`).set(auth).expect(429);

    // Four asked so far; six more fit into the minute, the eleventh does not reach the API.
    product.mockResolvedValue(null);
    for (let i = 0; i < 6; i++)
      await http.get(`/api/foods/barcode/${barcode()}`).set(auth).expect(404);
    const late = await http.get(`/api/foods/barcode/${barcode()}`).set(auth).expect(429);
    expect(late.body.message).toBe('try_later');
    expect(product).toHaveBeenCalledTimes(10);
    // What we have is still answered.
    await http.get(`/api/foods/barcode/${known}`).set(auth).expect(200);

    await http.get('/api/foods/barcode/12ab').set(auth).expect(400);
  });

  it('a re-import updates by barcode, keeps what the admin area edited since', async () => {
    const repo = new DrizzleFoodRepository(db);
    const [a, b] = [barcode(), barcode()];
    const product = (code: string, kcal: number) => ({
      barcode: code,
      names: { ru: `Сырок ${code}` },
      brand: null,
      kcal,
      protein: 8,
      fat: 20,
      carbs: 30,
      measures: [],
    });
    expect(await repo.saveOff([product(a, 330), product(b, 330)], new Date())).toEqual({
      inserted: 2,
      updated: 0,
      kept: 0,
    });
    // An admin edit: written after the import.
    await db
      .update(foods)
      .set({ kcal: 340, updatedAt: new Date(Date.now() + 1000) })
      .where(eq(foods.barcode, b));
    expect(await repo.saveOff([product(a, 335), product(b, 335)], new Date())).toEqual({
      inserted: 0,
      updated: 1,
      kept: 1,
    });
    expect((await repo.findByBarcode(a))?.kcal).toBe(335);
    expect((await repo.findByBarcode(b))?.kcal).toBe(340);
  });
});
