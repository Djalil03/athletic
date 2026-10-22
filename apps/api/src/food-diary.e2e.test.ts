/**
 * End-to-end: the food diary (task 042, SPEC nutrition 5 and 8) — «1 порция плова» = 300 g and
 * 3 × per 100 g, meal and day totals against the targets, one entry per clientId, «повторить
 * вчерашний завтрак» once, snapshots kept when the food changes, the meals list and the limits.
 * Users (and their diaries) are removed in afterAll. Needs a migrated and seeded database
 * (DATABASE_URL); skipped otherwise.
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
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
const today = daysAgo(0);
const yesterday = daysAgo(1);

interface Meal {
  id: string;
  key: string | null;
  name: string | null;
  hidden: boolean;
}
interface Entry {
  id: string;
  mealId: string;
  grams: number;
  measureKey: string | null;
  measureAmount: number | null;
  nutrients: { kcal: number; protein: number; fat: number; carbs: number };
  food: { id: string; name: string };
}

describe.skipIf(!hasDb)('food diary', () => {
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

  it('1 portion of plov = 300 g and 3 × per 100 g; meal and day totals; against the targets', async () => {
    const auth = await register('diary');
    const meals = (await http.get('/api/me/nutrition/meals').set(auth).expect(200)).body as Meal[];
    expect(meals.map((m) => m.key)).toEqual(['breakfast', 'lunch', 'dinner', 'snack']);
    const [breakfast, lunch] = meals;

    const day0 = await http.get(`/api/me/nutrition/days/${today}`).set(auth).expect(200);
    expect(day0.body).toMatchObject({ targets: null, targetsMissing: 'profile_required' });
    expect(day0.body.meals).toHaveLength(4);

    const plov = (
      await http
        .post('/api/me/nutrition/entries')
        .set(auth)
        .send({
          clientId: randomUUID(),
          date: today,
          mealId: lunch.id,
          foodId: await slugId('plov'),
          measureKey: 'portion',
          amount: 1,
        })
        .expect(201)
    ).body as Entry;
    expect(plov).toMatchObject({
      grams: 300,
      measureKey: 'portion',
      measureAmount: 1,
      nutrients: { kcal: 579, protein: 24, fat: 27, carbs: 60 },
      food: { name: 'Плов' },
    });
    // 2 manty = 90 g: 189,9 kcal; and 150 g of cooked buckwheat for breakfast.
    await http
      .post('/api/me/nutrition/entries')
      .set(auth)
      .send({
        clientId: randomUUID(),
        date: today,
        mealId: lunch.id,
        foodId: await slugId('manty'),
        measureKey: 'piece',
        amount: 2,
      })
      .expect(201)
      .expect((r) => expect(r.body).toMatchObject({ grams: 90, nutrients: { kcal: 189.9 } }));
    await http
      .post('/api/me/nutrition/entries')
      .set(auth)
      .send({
        clientId: randomUUID(),
        date: today,
        mealId: breakfast.id,
        foodId: await slugId('buckwheat-cooked'),
        grams: 150,
      })
      .expect(201);

    // The targets: a profile and a weight.
    await http
      .put('/api/me/nutrition/profile')
      .set(auth)
      .send({
        sex: 'male',
        birthDate: '1996-01-01',
        heightCm: 180,
        activity: 'moderate',
        goal: 'bulk',
        customTargets: null,
      })
      .expect(200);
    await http
      .post('/api/me/body-metrics')
      .set(auth)
      .send({ weightKg: 80, measuredOn: yesterday })
      .expect(204);
    const day = (await http.get(`/api/me/nutrition/days/${today}`).set(auth).expect(200)).body;
    const lunchDay = day.meals.find((m: Meal) => m.id === lunch.id);
    expect(lunchDay.total).toEqual({ kcal: 768.9, protein: 33, fat: 36.9, carbs: 76.2 });
    const breakfastDay = day.meals.find((m: Meal) => m.id === breakfast.id);
    expect(breakfastDay.total).toEqual({ kcal: 165, protein: 6.3, fat: 1.7, carbs: 32 });
    expect(day.total).toEqual({ kcal: 933.9, protein: 39.3, fat: 38.6, carbs: 108.2 });
    expect(day.targetsMissing).toBeNull();
    expect(day.against.kcal).toBeCloseTo(day.total.kcal - day.targets.kcal, 1);
    expect(day.against.protein).toBeCloseTo(39.3 - 160, 1);

    const history = await http
      .get(`/api/me/nutrition/history?from=${yesterday}&to=${today}`)
      .set(auth)
      .expect(200);
    expect(history.body).toEqual([{ date: today, ...day.total }]);
  });

  it('the same clientId once; another entry under it is 409; edit and delete', async () => {
    const auth = await register('idem');
    const [breakfast, lunch] = (await http.get('/api/me/nutrition/meals').set(auth)).body as Meal[];
    const body = {
      clientId: randomUUID(),
      date: today,
      mealId: breakfast.id,
      foodId: await slugId('buckwheat-cooked'),
      grams: 200,
    };
    const first = await http.post('/api/me/nutrition/entries').set(auth).send(body).expect(201);
    const again = await http.post('/api/me/nutrition/entries').set(auth).send(body).expect(200);
    expect(again.body).toEqual(first.body);
    await http
      .post('/api/me/nutrition/entries')
      .set(auth)
      .send({ ...body, foodId: await slugId('plov') })
      .expect(409);
    const day = (await http.get(`/api/me/nutrition/days/${today}`).set(auth)).body;
    expect(day.meals[0].entries).toHaveLength(1);

    const moved = await http
      .patch(`/api/me/nutrition/entries/${first.body.id}`)
      .set(auth)
      .send({ grams: 100, mealId: lunch.id })
      .expect(200);
    expect(moved.body).toMatchObject({ grams: 100, mealId: lunch.id, nutrients: { kcal: 110 } });
    await http.delete(`/api/me/nutrition/entries/${first.body.id}`).set(auth).expect(204);
    await http.delete(`/api/me/nutrition/entries/${first.body.id}`).set(auth).expect(404);
  });

  it('«повторить вчерашний завтрак»: copied once; the snapshot stays when the food changes', async () => {
    const auth = await register('copy');
    const [breakfast, lunch] = (await http.get('/api/me/nutrition/meals').set(auth)).body as Meal[];
    const own = await http
      .post('/api/me/foods')
      .set(auth)
      .send({ name: 'Сырники мамины', kcal: 220, protein: 15, fat: 9, carbs: 20, measures: [] })
      .expect(201);
    const add = (mealId: string, foodId: string, grams: number) =>
      http
        .post('/api/me/nutrition/entries')
        .set(auth)
        .send({ clientId: randomUUID(), date: yesterday, mealId, foodId, grams })
        .expect(201);
    await add(breakfast.id, own.body.id, 150);
    await add(breakfast.id, await slugId('buckwheat-cooked'), 200);
    await add(lunch.id, await slugId('plov'), 300);

    const copy = await http
      .post(`/api/me/nutrition/days/${today}/copy`)
      .set(auth)
      .send({ fromDate: yesterday, mealId: breakfast.id })
      .expect(200);
    expect(copy.body.copied).toBe(2);
    const todayBreakfast = copy.body.day.meals.find((m: Meal) => m.id === breakfast.id);
    expect(todayBreakfast.entries.map((e: Entry) => [e.food.name, e.grams])).toEqual([
      ['Сырники мамины', 150],
      ['Гречка отварная', 200],
    ]);
    expect(copy.body.day.meals.find((m: Meal) => m.id === lunch.id).entries).toHaveLength(0);
    const again = await http
      .post(`/api/me/nutrition/days/${today}/copy`)
      .set(auth)
      .send({ fromDate: yesterday, mealId: breakfast.id })
      .expect(200);
    expect(again.body.copied).toBe(0);
    // The whole day: only lunch is new.
    const all = await http
      .post(`/api/me/nutrition/days/${today}/copy`)
      .set(auth)
      .send({ fromDate: yesterday })
      .expect(200);
    expect(all.body.copied).toBe(1);
    await http
      .post(`/api/me/nutrition/days/${today}/copy`)
      .set(auth)
      .send({ fromDate: today })
      .expect(400);

    // The food changes: yesterday's entry keeps 330 kcal (150 g × 220).
    await http.patch(`/api/me/foods/${own.body.id}`).set(auth).send({ kcal: 300 }).expect(200);
    const before = (await http.get(`/api/me/nutrition/days/${yesterday}`).set(auth)).body;
    const entry = before.meals[0].entries.find((e: Entry) => e.food.id === own.body.id);
    expect(entry.nutrients.kcal).toBe(330);
    expect(entry.food.kcal).toBe(300);
    // A new amount scales the snapshot, not the changed food: 75 g → 165.
    const half = await http
      .patch(`/api/me/nutrition/entries/${entry.id}`)
      .set(auth)
      .send({ grams: 75 })
      .expect(200);
    expect(half.body.nutrients.kcal).toBe(165);

    // An own food with entries is hidden, not deleted: the entries keep it.
    await http.delete(`/api/me/foods/${own.body.id}`).set(auth).expect(204);
    await http.get(`/api/foods/${own.body.id}`).set(auth).expect(404);
    const after = (await http.get(`/api/me/nutrition/days/${yesterday}`).set(auth)).body;
    expect(after.meals[0].entries[0].food.name).toBe('Сырники мамины');
    // «Мои недавние» first in the search.
    const recent = await http.get('/api/foods?query=гречк').set(auth).expect(200);
    expect(recent.body.items[0]).toMatchObject({ name: 'Гречка отварная', recent: true });
    // The tabs (044): only the recent ones, only my own (a hidden one is not among them).
    const tab = await http.get('/api/foods?scope=recent').set(auth).expect(200);
    expect(tab.body.items.map((f: { name: string }) => f.name).sort()).toEqual([
      'Гречка отварная',
      'Плов',
    ]);
    const mine = await http.get('/api/foods?scope=mine').set(auth).expect(200);
    expect(mine.body.items).toEqual([]);
  });

  it('meals: renamed, reordered, a new one, removed (hidden with entries); 9 → 400; 3500 g asks', async () => {
    const auth = await register('meals');
    const [b, l, d, s] = (await http.get('/api/me/nutrition/meals').set(auth)).body as Meal[];
    // Dinner has an entry: removed from the list it is hidden, not deleted.
    await http
      .post('/api/me/nutrition/entries')
      .set(auth)
      .send({
        clientId: randomUUID(),
        date: today,
        mealId: d.id,
        foodId: await slugId('plov'),
        grams: 3500,
      })
      .expect(400)
      .expect((r) =>
        expect(r.body).toMatchObject({ message: 'amount_too_large', details: { grams: 3500 } }),
      );
    await http
      .post('/api/me/nutrition/entries')
      .set(auth)
      .send({
        clientId: randomUUID(),
        date: today,
        mealId: d.id,
        foodId: await slugId('plov'),
        grams: 3500,
        confirm: true,
      })
      .expect(201);
    const saved = await http
      .put('/api/me/nutrition/meals')
      .set(auth)
      .send({ meals: [{ id: l.id }, { id: b.id, name: 'Ранний завтрак' }, { name: 'Полдник' }] })
      .expect(200);
    expect(saved.body.map((m: Meal) => [m.key, m.name, m.hidden])).toEqual([
      ['lunch', null, false],
      ['breakfast', 'Ранний завтрак', false],
      [null, 'Полдник', false],
      ['dinner', null, true],
    ]);
    expect(saved.body.map((m: Meal) => m.id)).not.toContain(s.id);
    // The hidden dinner still shows on the day it has entries, and takes no new ones.
    const day = (await http.get(`/api/me/nutrition/days/${today}`).set(auth)).body;
    expect(day.meals.map((m: Meal) => m.key ?? m.name)).toEqual([
      'lunch',
      'breakfast',
      'Полдник',
      'dinner',
    ]);
    await http
      .post('/api/me/nutrition/entries')
      .set(auth)
      .send({
        clientId: randomUUID(),
        date: today,
        mealId: d.id,
        foodId: await slugId('plov'),
        grams: 100,
      })
      .expect(404);

    const nine = Array.from({ length: 9 }, (_, i) => ({ name: `Приём ${String(i + 1)}` }));
    await http
      .put('/api/me/nutrition/meals')
      .set(auth)
      .send({ meals: nine })
      .expect(400)
      .expect((r) => expect(r.body.message).toBe('too_many_meals'));
    await http
      .put('/api/me/nutrition/meals')
      .set(auth)
      .send({ meals: nine.slice(0, 8) })
      .expect(200);

    // Dates: after tomorrow, nothing.
    const future = daysAgo(-3);
    await http.get(`/api/me/nutrition/days/${future}`).set(auth).expect(400);
  });
});
