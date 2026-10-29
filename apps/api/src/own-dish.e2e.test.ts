/**
 * End-to-end: «моё блюдо» (task 056, SPEC app-v2 N6) — a dish of one's own from foods and grams:
 * its values per 100 g by the parts, «1 порция» = all its grams, the parts on its card. The
 * users are removed in afterAll. Needs a migrated + seeded database (DATABASE_URL); skipped
 * otherwise.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { foods, users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;

describe.skipIf(!hasDb)('own dish', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  const created: string[] = [];

  const register = async (name: string) => {
    const reg = await http
      .post('/api/auth/register')
      .send({ email: `e2e-${name}-${run}@example.com`, password: 'password123', displayName: name })
      .expect(201);
    created.push(reg.body.user.id);
    return { authorization: `Bearer ${reg.body.accessToken}` };
  };
  const slugId = async (slug: string) =>
    (await db.query.foods.findFirst({ where: eq(foods.slug, slug), columns: { id: true } }))!.id;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
  });

  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    await app?.close();
  });

  it('potatoes 200 g + chicken breast 150 g → a dish of 350 g, its values by the parts, the parts on the card', async () => {
    const auth = await register('dish');
    const potato = await slugId('potato-boiled');
    const chicken = await slugId('chicken-breast-cooked');
    const dish = await http
      .post('/api/me/foods')
      .set(auth)
      .send({
        name: 'Картошка с курицей',
        ingredients: [
          { foodId: potato, grams: 200 },
          { foodId: chicken, grams: 150 },
        ],
      })
      .expect(201);
    // 164 + 229,5 kcal in 350 g.
    expect(dish.body).toMatchObject({
      type: 'dish',
      source: 'user',
      own: true,
      name: 'Картошка с курицей',
      kcal: 112.4,
      measures: [{ key: 'portion', grams: 350 }],
    });
    expect(dish.body.ingredients).toEqual([
      { foodId: potato, name: 'Картофель отварной', grams: 200 },
      { foodId: chicken, name: 'Куриная грудка отварная', grams: 150 },
    ]);
    const card = await http
      .get(`/api/foods/${String(dish.body.id)}`)
      .set(auth)
      .expect(200);
    expect(card.body.ingredients).toHaveLength(2);
    // Elsewhere (the search) no parts are sent.
    const found = await http
      .get('/api/foods?query=Картошка%20с%20курицей&scope=mine')
      .set(auth)
      .expect(200);
    expect(found.body.items[0]).toMatchObject({ id: dish.body.id, ingredients: null });
  });

  it('a part nobody can see → 404; grams out of range → invalid_food; a product still needs its values', async () => {
    const auth = await register('dish-bad');
    await http
      .post('/api/me/foods')
      .set(auth)
      .send({
        name: 'Нечто',
        ingredients: [{ foodId: '00000000-0000-4000-8000-000000000000', grams: 100 }],
      })
      .expect(404);
    const bad = await http
      .post('/api/me/foods')
      .set(auth)
      .send({ name: 'Нечто', ingredients: [{ foodId: await slugId('banana'), grams: 0 }] })
      .expect(400);
    expect(bad.body.details).toEqual([{ path: 'ingredients.0.grams', code: 'out_of_range' }]);
    await http.post('/api/me/foods').set(auth).send({ name: 'Без КБЖУ' }).expect(400);
  });

  it('«примерно» (task 058): one food per name, marked; corrected — the user’s own', async () => {
    const auth = await register('estimate');
    const guess = {
      name: 'Опунция жареная',
      estimate: true,
      kcal: 150,
      protein: 1,
      fat: 9,
      carbs: 15,
      measures: [],
    };
    const first = await http.post('/api/me/foods').set(auth).send(guess).expect(201);
    expect(first.body).toMatchObject({ source: 'estimate', own: true, kcal: 150 });
    // The same words again, another case and «ё»: the same food, not a second one.
    const again = await http
      .post('/api/me/foods')
      .set(auth)
      .send({ ...guess, name: 'опунция ЖАРЁНАЯ', kcal: 170 })
      .expect(201);
    expect(again.body).toMatchObject({ id: first.body.id, kcal: 150 });
    const mine = await http.get('/api/foods?query=опунция&scope=mine').set(auth).expect(200);
    expect(mine.body.items).toHaveLength(1);

    // A new name only: still a guess.
    const id = String(first.body.id);
    const renamed = await http
      .patch(`/api/me/foods/${id}`)
      .set(auth)
      .send({ name: 'Опунция во фритюре' })
      .expect(200);
    expect(renamed.body.source).toBe('estimate');
    const fixed = await http.patch(`/api/me/foods/${id}`).set(auth).send({ kcal: 180 }).expect(200);
    expect(fixed.body).toMatchObject({ source: 'user', kcal: 180 });
  });
});
