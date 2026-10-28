/**
 * End-to-end: «Частое» under a meal (task 054, SPEC app-v2 N1) — the foods written into a meal
 * most in 30 days with last time's amount, pins first, each meal on its own. The users are
 * removed in afterAll. Needs a migrated + seeded database (DATABASE_URL); skipped otherwise.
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
const today = new Date().toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

interface Frequent {
  food: { id: string; name: string };
  pinId: string | null;
  grams: number;
  measureKey: string | null;
  measureAmount: number | null;
  kcal: number;
}
type Auth = { authorization: string };

describe.skipIf(!hasDb)('frequent foods', () => {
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
  const meals = async (auth: Auth) =>
    (await http.get('/api/me/nutrition/meals').set(auth).expect(200)).body as {
      id: string;
      key: string;
    }[];
  const add = (auth: Auth, mealId: string, slug: string, date: string, amount: object) =>
    slugId(slug).then((foodId) =>
      http
        .post('/api/me/nutrition/entries')
        .set(auth)
        .send({ clientId: randomUUID(), date, mealId, foodId, ...amount })
        .expect(201),
    );
  const frequent = async (auth: Auth, mealId: string) =>
    (await http.get(`/api/me/nutrition/frequent?mealId=${mealId}`).set(auth).expect(200))
      .body as Frequent[];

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

  it('cottage cheese 3, eggs 2, banana 1 in breakfast → that order; a pinned kefir first', async () => {
    const auth = await register('frequent');
    const [breakfast, lunch] = await meals(auth);
    // The diary writes up to two days back (042): the history is from the last days.
    for (const d of [today, daysAgo(1), daysAgo(2)])
      await add(auth, breakfast.id, 'cottage-cheese-5', d, { grams: 200 });
    await add(auth, breakfast.id, 'egg', daysAgo(1), { grams: 110 });
    await add(auth, breakfast.id, 'egg', today, { measureKey: 'piece', amount: 2 });
    await add(auth, breakfast.id, 'banana', daysAgo(2), { measureKey: 'piece', amount: 1 });
    // Lunch is counted on its own.
    await add(auth, lunch.id, 'banana', today, { grams: 120 });
    await add(auth, lunch.id, 'banana', daysAgo(1), { grams: 120 });

    let list = await frequent(auth, breakfast.id);
    expect(list.map((f) => f.food.name)).toEqual(['Творог 5 %', 'Яйцо куриное', 'Банан']);
    // Last time's amount: eggs «2 шт» as entered, its kcal.
    expect(list[1]).toMatchObject({ grams: 110, measureKey: 'piece', measureAmount: 2 });
    expect(list[1].kcal).toBeGreaterThan(0);
    expect((await frequent(auth, lunch.id)).map((f) => f.food.name)).toEqual(['Банан']);

    const pin = await http
      .post('/api/me/nutrition/pins')
      .set(auth)
      .send({ mealId: breakfast.id, foodId: await slugId('kefir-1') })
      .expect(201);
    // Pinned again: the same pin.
    const again = await http
      .post('/api/me/nutrition/pins')
      .set(auth)
      .send({ mealId: breakfast.id, foodId: await slugId('kefir-1') })
      .expect(201);
    expect(again.body.id).toBe(pin.body.id);
    list = await frequent(auth, breakfast.id);
    expect(list.map((f) => f.food.name)).toEqual([
      'Кефир 1 %',
      'Творог 5 %',
      'Яйцо куриное',
      'Банан',
    ]);
    // Never written: a cup of it.
    expect(list[0]).toMatchObject({ pinId: pin.body.id, measureKey: 'cup', measureAmount: 1 });

    await http
      .delete(`/api/me/nutrition/pins/${String(pin.body.id)}`)
      .set(auth)
      .expect(204);
    await http
      .delete(`/api/me/nutrition/pins/${String(pin.body.id)}`)
      .set(auth)
      .expect(404);
    expect((await frequent(auth, breakfast.id))[0].food.name).toBe('Творог 5 %');
  });

  it('nothing written — an empty list; another’s meal — 404', async () => {
    const auth = await register('frequent-empty');
    const [breakfast] = await meals(auth);
    expect(await frequent(auth, breakfast.id)).toEqual([]);
    const other = await register('frequent-other');
    await http.get(`/api/me/nutrition/frequent?mealId=${breakfast.id}`).set(other).expect(404);
  });
});
