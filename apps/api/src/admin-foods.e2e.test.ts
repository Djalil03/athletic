/**
 * End-to-end: the admin area's foods (task 045) — a portion edited from 300 to 350 g counts for
 * new diary entries and leaves the old one alone, the «не сходится» filter, the read-through of
 * one language, delete or hide, an athlete's own food into the base. Users are removed and the
 * test foods deleted in afterAll. Needs a migrated and seeded database (DATABASE_URL); skipped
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
const today = new Date().toISOString().slice(0, 10);

interface AdminFood {
  id: string;
  source: string;
  ownerId: string | null;
  mismatch: boolean;
  hidden: boolean;
  measures: { key: string; grams: number }[];
  translations: { locale: string; name: string; aliases: string[]; status: string }[];
}

describe.skipIf(!hasDb)('admin foods', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  let admin: Record<string, string>;
  let user: Record<string, string>;
  const created: string[] = [];
  const made: string[] = [];

  const register = async (name: string) => {
    const email = `e2e-${name}-${run}@example.com`;
    const reg = await http
      .post('/api/auth/register')
      .send({ email, password: 'password123', displayName: name })
      .expect(201);
    created.push(reg.body.user.id);
    return { id: reg.body.user.id as string, email, token: reg.body.accessToken as string };
  };
  const dish = (name: string, extra: Record<string, unknown> = {}) => ({
    type: 'dish',
    kcal: 193,
    protein: 8,
    fat: 9,
    carbs: 20,
    measures: [{ key: 'portion', grams: 300 }],
    translations: [
      { locale: 'ru', name, aliases: ['тест'], status: 'reviewed' },
      { locale: 'kk', name: `${name} kk`, aliases: [], status: 'machine' },
      { locale: 'en', name: '', aliases: [], status: 'machine' },
    ],
    hidden: false,
    ...extra,
  });

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
    const a = await register('foods-admin');
    await db.update(users).set({ role: 'admin' }).where(eq(users.id, a.id));
    const login = await http
      .post('/api/auth/login')
      .send({ email: a.email, password: 'password123' })
      .expect(200);
    admin = { authorization: `Bearer ${login.body.accessToken}` };
    user = { authorization: `Bearer ${(await register('foods-user')).token}` };
  });

  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    if (made.length) await db.delete(foods).where(inArray(foods.id, made));
    await app?.close();
  });

  it('only the admin', async () => {
    await http.get('/api/admin/foods').set(user).expect(403);
    await http.post('/api/admin/foods').set(user).send(dish('Нет')).expect(403);
  });

  it('a portion 300 → 350 g counts for new entries; the old one keeps 300 g and its kcal', async () => {
    const food = (
      await http
        .post('/api/admin/foods')
        .set(admin)
        .send(dish(`Плов ${run}`))
        .expect(201)
    ).body as AdminFood;
    made.push(food.id);
    expect(food).toMatchObject({ source: 'athletic', mismatch: false });
    // An empty name is no translation.
    expect(food.translations.map((t) => t.locale).sort()).toEqual(['kk', 'ru']);

    const [lunch] = (await http.get('/api/me/nutrition/meals').set(user)).body as { id: string }[];
    const eat = () =>
      http
        .post('/api/me/nutrition/entries')
        .set(user)
        .send({
          clientId: randomUUID(),
          date: today,
          mealId: lunch.id,
          foodId: food.id,
          measureKey: 'portion',
          amount: 1,
        })
        .expect(201);
    const before = (await eat()).body;
    expect(before).toMatchObject({ grams: 300, nutrients: { kcal: 579 } });

    await http
      .put(`/api/admin/foods/${food.id}`)
      .set(admin)
      .send(dish(`Плов ${run}`, { measures: [{ key: 'portion', grams: 350 }] }))
      .expect(200);
    const after = (await eat()).body;
    expect(after).toMatchObject({ grams: 350, nutrients: { kcal: 675.5 } });
    const day = (await http.get(`/api/me/nutrition/days/${today}`).set(user)).body;
    const entries = day.meals[0].entries as {
      id: string;
      grams: number;
      nutrients: { kcal: number };
    }[];
    expect(entries.find((e) => e.id === before.id)).toMatchObject({
      grams: 300,
      nutrients: { kcal: 579 },
    });

    // Entries point at it: not deleted, hidden.
    const del = await http.delete(`/api/admin/foods/${food.id}`).set(admin).expect(409);
    expect(del.body).toMatchObject({ message: 'food_in_use', details: { entries: 2 } });
    await http
      .put(`/api/admin/foods/${food.id}`)
      .set(admin)
      .send(dish(`Плов ${run}`, { hidden: true }))
      .expect(200);
    const search = await http
      .get(`/api/foods?query=${encodeURIComponent(`Плов ${run}`)}`)
      .set(user);
    expect(search.body.items.map((f: { id: string }) => f.id)).not.toContain(food.id);
  });

  it('«не сходится» lists what is more than 15 % off; the checks; a food without entries is deleted', async () => {
    const off = (
      await http
        .post('/api/admin/foods')
        .set(admin)
        .send(dish(`Не сходится ${run}`, { kcal: 300 }))
        .expect(201)
    ).body as AdminFood;
    made.push(off.id);
    expect(off.mismatch).toBe(true);
    const page = await http
      .get(`/api/admin/foods?mismatch=true&query=${encodeURIComponent(run)}`)
      .set(admin)
      .expect(200);
    expect(page.body.items.map((f: AdminFood) => f.id)).toEqual([off.id]);
    expect(page.body.total).toBe(1);
    // The seed's foods all add up (040).
    const seeded = await http
      .get('/api/admin/foods?mismatch=true&source=athletic&limit=200')
      .set(admin);
    expect(seeded.body.items.every((f: AdminFood) => f.mismatch)).toBe(true);

    const bad = await http
      .post('/api/admin/foods')
      .set(admin)
      .send(
        dish('', {
          kcal: 1200,
          translations: [{ locale: 'ru', name: ' ', aliases: [], status: 'whatever' }],
        }),
      )
      .expect(400);
    expect(bad.body.details).toEqual([
      { path: 'name.ru', code: 'required' },
      { path: 'kcal', code: 'out_of_range' },
      { path: 'status.ru', code: 'invalid' },
    ]);

    await http.delete(`/api/admin/foods/${off.id}`).set(admin).expect(204);
    await http.get(`/api/admin/foods/${off.id}`).set(admin).expect(404);
  });

  it('the read-through of one language; filters by status, type and source', async () => {
    const food = (
      await http
        .post('/api/admin/foods')
        .set(admin)
        .send(dish(`Вычитка ${run}`))
        .expect(201)
    ).body as AdminFood;
    made.push(food.id);
    const machine = await http
      .get(`/api/admin/foods?status=machine&locale=kk&query=${encodeURIComponent(run)}`)
      .set(admin);
    expect(machine.body.items.map((f: AdminFood) => f.id)).toContain(food.id);

    const kk = await http
      .patch(`/api/admin/foods/${food.id}/translations/kk`)
      .set(admin)
      .send({ name: 'Палау тест', aliases: ['Ош'], status: 'reviewed' })
      .expect(200);
    expect(kk.body.translations).toContainEqual({
      locale: 'kk',
      name: 'Палау тест',
      aliases: ['ош'],
      status: 'reviewed',
    });
    const stillMachine = await http
      .get(`/api/admin/foods?status=machine&locale=kk&query=${encodeURIComponent(run)}`)
      .set(admin);
    expect(stillMachine.body.items.map((f: AdminFood) => f.id)).not.toContain(food.id);

    const dishes = await http.get('/api/admin/foods?type=dish&source=athletic&limit=5').set(admin);
    expect(
      dishes.body.items.every(
        (f: { type: string; source: string }) => f.type === 'dish' && f.source === 'athletic',
      ),
    ).toBe(true);
    expect(dishes.body.total).toBeGreaterThanOrEqual(50);
    expect(dishes.body.nextCursor).toBeTruthy();
  });

  it('an athlete’s own food goes into the base: seen by everyone, its names to be read through', async () => {
    const own = await http
      .post('/api/me/foods')
      .set(user)
      .send({ name: `Сырок ${run}`, kcal: 330, protein: 8, fat: 20, carbs: 30, measures: [] })
      .expect(201);
    made.push(own.body.id);
    const listed = await http
      .get(`/api/admin/foods?source=user&query=${encodeURIComponent(run)}`)
      .set(admin);
    expect(listed.body.items.map((f: AdminFood) => f.id)).toContain(own.body.id);

    const published = await http
      .post(`/api/admin/foods/${own.body.id}/publish`)
      .set(admin)
      .expect(200);
    expect(published.body).toMatchObject({ source: 'athletic', ownerId: null });
    expect(
      published.body.translations.every((t: { status: string }) => t.status === 'machine'),
    ).toBe(true);
    const other = { authorization: `Bearer ${(await register('foods-other')).token}` };
    const seen = await http
      .get(`/api/foods?query=${encodeURIComponent(`Сырок ${run}`)}`)
      .set(other);
    expect(seen.body.items.map((f: { id: string }) => f.id)).toContain(own.body.id);

    await http.post(`/api/admin/foods/${own.body.id}/publish`).set(admin).expect(409);
  });

  it('two tabs, one food: the second save is refused with 409 changed_meanwhile (task 063)', async () => {
    const food = (
      await http
        .post('/api/admin/foods')
        .set(admin)
        .send(dish(`Двойной ${run}`))
        .expect(201)
    ).body as AdminFood & { updatedAt: string };
    made.push(food.id);
    const save = (name: string, expectedUpdatedAt?: string) =>
      http
        .put(`/api/admin/foods/${food.id}`)
        .set(admin)
        .send({ ...dish(name), ...(expectedUpdatedAt && { expectedUpdatedAt }) });
    const first = await save(`Первый ${run}`, food.updatedAt).expect(200);
    expect(first.body.updatedAt).not.toBe(food.updatedAt);
    const late = await save(`Второй ${run}`, food.updatedAt).expect(409);
    expect(late.body.message).toBe('changed_meanwhile');
    const now = (await http.get(`/api/admin/foods/${food.id}`).set(admin).expect(200))
      .body as AdminFood;
    expect(now.translations.find((t) => t.locale === 'ru')?.name).toBe(`Первый ${run}`);
    await save(`Третий ${run}`, first.body.updatedAt).expect(200);
  });

  it('the admin search treats ё as е (task 063)', async () => {
    const tag = run.replace(/[^a-z]/g, '');
    const food = (
      await http
        .post('/api/admin/foods')
        .set(admin)
        .send(dish(`Лёгкий йогурт ${tag}`))
        .expect(201)
    ).body as AdminFood;
    made.push(food.id);
    const res = await http
      .get('/api/admin/foods')
      .query({ query: `легкий йогурт ${tag}` })
      .set(admin)
      .expect(200);
    expect(res.body.items.map((f: { id: string }) => f.id)).toContain(food.id);
  });
});
