/**
 * End-to-end: foods and dishes (task 040, SPEC nutrition 6) — the search over our own base (plov
 * and its portion, manty by the piece, buckwheat dry and cooked), «мой продукт» seen only by its
 * author, the checks, and the search time. Users (and with them their foods) are removed in
 * afterAll. Needs a migrated and seeded database (DATABASE_URL); skipped otherwise.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;

interface Food {
  id: string;
  name: string;
  type: string;
  source: string;
  own: boolean;
  kcal: number;
  measures: { key: string; grams: number }[];
}

describe.skipIf(!hasDb)('foods', () => {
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
  const search = async (auth: Record<string, string>, query: string, extra = '') =>
    (
      await http
        .get(`/api/foods?query=${encodeURIComponent(query)}${extra}`)
        .set(auth)
        .expect(200)
    ).body as { items: Food[]; nextCursor: string | null };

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

  it('«плов» → Плов with a 300 g portion; «манты» → by the piece; «гречк» → dry and cooked', async () => {
    const auth = await register('foods');
    const plov = (await search(auth, 'плов')).items;
    expect(plov[0]).toMatchObject({ name: 'Плов', type: 'dish', source: 'athletic', own: false });
    expect(plov[0].measures).toContainEqual({ key: 'portion', grams: 300 });

    const manty = (await search(auth, 'манты')).items[0];
    expect(manty.name).toBe('Манты');
    expect(manty.measures).toContainEqual({ key: 'piece', grams: 45 });

    const names = (await search(auth, 'гречк')).items.map((f) => f.name);
    expect(names).toEqual(expect.arrayContaining(['Гречка сухая', 'Гречка отварная']));
    // A good match of any source before a weak one of ours: every kefir before «Зефир».    const kefirs = (await search(auth, 'кефир')).items.slice(0, 3).map((f) => f.name);    expect(kefirs.every((n) => n.toLowerCase().includes('кефир')), kefirs.join(', ')).toBe(true);

    // A typo, the other language, an alias, the type filter, the card.
    expect((await search(auth, 'пелмени')).items[0].name).toBe('Пельмени');
    expect((await search(auth, 'палау', '&locale=kk')).items[0].name).toBe('Палау');
    expect((await search(auth, 'ош')).items.map((f) => f.name)).toContain('Плов');
    const dishes = await search(auth, 'гречк', '&type=dish');
    expect(dishes.items.every((f) => f.type === 'dish')).toBe(true);
    const card = await http.get(`/api/foods/${plov[0].id}`).set(auth).expect(200);
    expect(card.body).toMatchObject({ name: 'Плов', kcal: 193 });
    await http
      .get('/api/foods/00000000-0000-4000-8000-000000000000')
      .set(auth)
      .expect(404)
      .expect((r) => expect(r.body.message).toBe('food_not_found'));

    // In English.
    const en = await http.get('/api/foods?query=plov&locale=en').set(auth).expect(200);
    expect(en.body.items[0].name).toBe('Plov');
  });

  it('pages through the list with a cursor', async () => {
    const auth = await register('pages');
    const first = (await http.get('/api/foods?limit=5').set(auth).expect(200)).body as {
      items: Food[];
      nextCursor: string;
    };
    expect(first.items).toHaveLength(5);
    expect(first.nextCursor).toBeTruthy();
    const second = (
      await http.get(`/api/foods?limit=5&cursor=${first.nextCursor}`).set(auth).expect(200)
    ).body as { items: Food[] };
    expect(second.items.map((f) => f.id)).not.toContain(first.items[0].id);
    await http.get('/api/foods?cursor=nope').set(auth).expect(400);
  });

  it('«мой продукт»: seen by its author only, first in their search; checked; edited, deleted', async () => {
    const author = await register('author');
    const other = await register('other');
    const body = {
      name: 'Творог мамин',
      kcal: 121,
      protein: 17.2,
      fat: 5,
      carbs: 1.8,
      measures: [{ key: 'pack', grams: 200 }],
    };
    const mine = (await http.post('/api/me/foods').set(author).send(body).expect(201)).body as Food;
    expect(mine).toMatchObject({ name: 'Творог мамин', source: 'user', own: true });

    const forAuthor = (await search(author, 'творог')).items;
    expect(forAuthor[0].id).toBe(mine.id);
    expect(forAuthor.length).toBeGreaterThan(1);
    expect((await search(other, 'творог')).items.map((f) => f.id)).not.toContain(mine.id);
    await http.get(`/api/foods/${mine.id}`).set(other).expect(404);
    await http.patch(`/api/me/foods/${mine.id}`).set(other).send({ kcal: 130 }).expect(404);
    await http.delete(`/api/me/foods/${mine.id}`).set(other).expect(404);

    const bad = await http
      .post('/api/me/foods')
      .set(author)
      .send({ ...body, name: ' ', kcal: 1000, measures: [{ key: 'bowl', grams: 300 }] })
      .expect(400);
    expect(bad.body.message).toBe('invalid_food');
    expect(bad.body.details).toEqual([
      { path: 'name', code: 'required' },
      { path: 'kcal', code: 'out_of_range' },
      { path: 'measures.0.key', code: 'invalid' },
    ]);

    const edited = await http
      .patch(`/api/me/foods/${mine.id}`)
      .set(author)
      .send({ name: 'Творог домашний', kcal: 130 })
      .expect(200);
    expect(edited.body).toMatchObject({ name: 'Творог домашний', kcal: 130, protein: 17.2 });
    expect(edited.body.measures).toEqual([{ key: 'pack', grams: 200 }]);

    await http.delete(`/api/me/foods/${mine.id}`).set(author).expect(204);
    await http.get(`/api/foods/${mine.id}`).set(author).expect(404);
  });

  it('the search answers in under 200 ms', async () => {
    const auth = await register('timing');
    await search(auth, 'гречка');
    // Best of three: the first request of a connection pays for the pool.
    const times: number[] = [];
    for (const q of ['гречк', 'плов', 'малако']) {
      const start = performance.now();
      await search(auth, q);
      times.push(performance.now() - start);
    }
    expect(Math.min(...times)).toBeLessThan(200);
    expect(Math.max(...times)).toBeLessThan(500);
  });
});
