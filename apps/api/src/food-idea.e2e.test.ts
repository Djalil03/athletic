/**
 * End-to-end: «Идея под остаток» (task 057, SPEC app-v2 N7) — from 15:00 with enough left, a
 * protein and a side from one's frequent foods within the kcal left; nothing before 15:00 or with
 * little left; closed for the day, back the next. The users are removed in afterAll. Needs a
 * migrated + seeded database (DATABASE_URL); skipped otherwise.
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
const iso = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const today = iso(0);

type Auth = { authorization: string };
interface Idea {
  remaining: { kcal: number; protein: number };
  items: { food: { id: string }; grams: number; kcal: number; protein: number }[];
  kcal: number;
  protein: number;
  meal: { id: string; key: string | null };
}

describe.skipIf(!hasDb)('food idea', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  const created: string[] = [];

  const slugId = async (slug: string) =>
    (await db.query.foods.findFirst({ where: eq(foods.slug, slug), columns: { id: true } }))!.id;
  /** A user with the questionnaire and a weight: the day has its targets. */
  const athlete = async (name: string) => {
    const reg = await http
      .post('/api/auth/register')
      .send({ email: `e2e-${name}-${run}@example.com`, password: 'password123', displayName: name })
      .expect(201);
    created.push(reg.body.user.id);
    const auth = { authorization: `Bearer ${reg.body.accessToken}` };
    await http
      .post('/api/me/body-metrics')
      .set(auth)
      .send({ measuredOn: iso(-2), weightKg: 80 })
      .expect(204);
    await http
      .put('/api/me/nutrition/profile')
      .set(auth)
      .send({
        sex: 'male',
        birthDate: '1995-01-01',
        heightCm: 180,
        activity: 'moderate',
        goal: 'maintain',
        customTargets: null,
      })
      .expect(200);
    const meals = (await http.get('/api/me/nutrition/meals').set(auth).expect(200)).body as {
      id: string;
      key: string;
    }[];
    const targets = (await http.get(`/api/me/nutrition/days/${today}`).set(auth).expect(200)).body
      .targets as { kcal: number; protein: number };
    return { auth, meals, targets };
  };
  const eat = async (auth: Auth, mealId: string, slug: string, date: string, grams: number) =>
    http
      .post('/api/me/nutrition/entries')
      .set(auth)
      .send({
        clientId: randomUUID(),
        date,
        mealId,
        foodId: await slugId(slug),
        grams,
        confirm: true,
      })
      .expect(201);
  const idea = async (auth: Auth, localTime: string, date = today) =>
    http.get(`/api/me/nutrition/idea?date=${date}&localTime=${localTime}`).set(auth).expect(200);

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

  it('16:00, about 1 000 kcal and little protein eaten → chicken breast and buckwheat of one’s frequent; 13:00 → none', async () => {
    const { auth, meals, targets } = await athlete('idea');
    const [breakfast, lunch] = meals;
    // Frequent: chicken breast and buckwheat, the days before.
    for (const d of [iso(-1), iso(-2)]) {
      await eat(auth, lunch.id, 'chicken-breast-cooked', d, 150);
      await eat(auth, lunch.id, 'buckwheat-cooked', d, 200);
    }
    // Today: 1 040 g of bananas — 1 000 kcal, 11 g of protein.
    await eat(auth, breakfast.id, 'banana', today, 1040);

    const res = (await idea(auth, '16:00')).body as Idea;
    expect(res.remaining.kcal).toBe(Math.round(targets.kcal - 998));
    expect(res.items.map((i) => i.food.id)).toEqual([
      await slugId('chicken-breast-cooked'),
      await slugId('buckwheat-cooked'),
    ]);
    expect(res.kcal).toBeLessThanOrEqual(res.remaining.kcal);
    expect(res.protein).toBeGreaterThan(30);
    // The nearest empty meal from 16:00 on.
    expect(res.meal.key).toBe('snack');

    expect((await idea(auth, '13:00')).text).toBe('');
    await http.get(`/api/me/nutrition/idea?date=${today}&localTime=4pm`).set(auth).expect(400);
  });

  it('what is in the diary of today is not offered again, the frequent or the base (task 065)', async () => {
    const { auth, meals } = await athlete('idea-eaten');
    const [breakfast, lunch] = meals;
    for (const d of [iso(-1), iso(-2)]) {
      await eat(auth, lunch.id, 'chicken-breast-cooked', d, 150);
      await eat(auth, lunch.id, 'buckwheat-cooked', d, 200);
    }
    // Today the chicken is eaten already, and the buckwheat's dry form: both are out.
    await eat(auth, lunch.id, 'chicken-breast-cooked', today, 100);
    await eat(auth, breakfast.id, 'buckwheat-dry', today, 30);
    await eat(auth, breakfast.id, 'banana', today, 900);
    const res = (await idea(auth, '16:00')).body as Idea;
    expect(res.items.length).toBeGreaterThan(0);
    const out = await Promise.all(
      ['chicken-breast-cooked', 'buckwheat-cooked', 'buckwheat-dry', 'banana'].map(slugId),
    );
    expect(res.items.map((i) => i.food.id).filter((id) => out.includes(id))).toEqual([]);
  });

  it('200 kcal left → none', async () => {
    const { auth, meals, targets } = await athlete('idea-full');
    // Sunflower oil: 899 kcal in 100 g, no protein — up to 200 kcal short of the target.
    await eat(
      auth,
      meals[1].id,
      'sunflower-oil',
      today,
      Math.round(((targets.kcal - 200) / 899) * 100),
    );
    expect((await idea(auth, '18:00')).text).toBe('');
  });

  it('closed: not again today; the next day it is back', async () => {
    const { auth } = await athlete('idea-closed');
    expect((await idea(auth, '17:00')).body).toMatchObject({ items: expect.any(Array) });
    await http.post('/api/me/nutrition/idea/dismiss').set(auth).send({ date: today }).expect(204);
    expect((await idea(auth, '17:00')).text).toBe('');
    expect((await idea(auth, '17:00', iso(1))).body).toMatchObject({ items: expect.any(Array) });
  });
});
