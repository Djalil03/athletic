// Task 025: the catalogue search (typos, aliases, filters, order), the card and «Моя история».
import { randomUUID } from 'node:crypto';
import { estimateOneRepMax } from '@athletic/core';
import type { INestApplication } from '@nestjs/common';
import { inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { exerciseIds } from './exercise-ids.test-helpers.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = Date.now().toString(36);
const localDate = new Date().toISOString().slice(0, 10);

interface Item {
  id: string;
  slug: string;
  name: string;
  equipment: string[];
  category: string;
  recent: boolean;
  primaryMuscles: string[];
}
type Auth = Record<string, string>;

describe.skipIf(!hasDb)('catalogue search', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let ex: Record<string, string>;
  const created: string[] = [];

  const register = async (name: string): Promise<Auth> => {
    const reg = await http
      .post('/api/auth/register')
      .send({ email: `e2e-${name}-${run}@example.com`, password: 'password123', displayName: name })
      .expect(201);
    created.push(reg.body.user.id);
    return { authorization: `Bearer ${reg.body.accessToken}` };
  };
  const search = async (auth: Auth, query: Record<string, unknown>) =>
    (await http.get('/api/exercises').query(query).set(auth).expect(200)).body as {
      items: Item[];
      nextCursor: string | null;
    };
  /** Every page of a search. */
  const all = async (auth: Auth, query: Record<string, unknown>) => {
    const items: Item[] = [];
    let cursor: string | null | undefined;
    do {
      const page = await search(auth, { ...query, limit: 50, ...(cursor && { cursor }) });
      items.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    return items;
  };
  const free = (auth: Auth, exerciseId: string, sets: { load: number; reps: number }[]) =>
    http
      .post('/api/me/workouts')
      .set(auth)
      .send({
        clientId: randomUUID(),
        performedOn: localDate,
        kind: 'free',
        exercises: [{ exerciseId, sets }],
      })
      .expect(201);

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    ex = await exerciseIds(app);
  });

  afterAll(async () => {
    if (created.length) await app.get<Db>(DB).delete(users).where(inArray(users.id, created));
    await app?.close();
  });

  it('forgives typos and finds gym names in any of the three languages', async () => {
    const auth = await register('typos');
    // The best of three: the other test files run at the same time and add their own load.
    let ms = Infinity;
    let typo = await search(auth, { query: 'подтягиваня' });
    for (let i = 0; i < 3; i++) {
      const t = performance.now();
      typo = await search(auth, { query: 'подтягиваня' });
      ms = Math.min(ms, performance.now() - t);
    }
    expect(typo.items[0].name).toMatch(/^Подтягивания/);
    expect(ms).toBeLessThan(200);

    const hammer = await search(auth, { query: 'hammer' });
    expect(hammer.items[0].slug).toBe('hammer-curl');
    // An alias of the translation, case and ё ignored.
    const alias = await search(auth, { query: 'Французский' });
    expect(alias.items.length).toBeGreaterThan(0);
    expect((await search(auth, { query: 'qqqzzz' })).items).toEqual([]);
  });

  it('my exercises of the last 30 days come first', async () => {
    const auth = await register('recent');
    const before = await search(auth, { query: 'жим' });
    expect(before.items[0].recent).toBe(false);
    await free(auth, ex['bench-press'], [{ load: 60, reps: 5 }]);
    const after = await search(auth, { query: 'жим' });
    expect(after.items[0]).toMatchObject({ slug: 'bench-press', recent: true });
    // Without a text: recent first, then by name.
    expect((await search(auth, {})).items[0].slug).toBe('bench-press');
  });

  it('«Мой зал» with a barbell, dumbbells and a bar: no machines and no cables', async () => {
    const auth = await register('gym');
    const me = await http
      .patch('/api/me')
      .set(auth)
      .send({ gymEquipment: ['pull-up-bar', 'dumbbells', 'barbell', 'barbell'] })
      .expect(200);
    expect(me.body.gymEquipment).toEqual(['barbell', 'dumbbells', 'pull-up-bar']);
    expect((await http.get('/api/me').set(auth).expect(200)).body.gymEquipment).toEqual([
      'barbell',
      'dumbbells',
      'pull-up-bar',
    ]);
    await http
      .patch('/api/me')
      .set(auth)
      .send({ gymEquipment: ['spaceship'] })
      .expect(400);

    const gym = await all(auth, { myGym: true });
    expect(gym.length).toBeGreaterThan(50);
    const allowed = new Set(['barbell', 'dumbbells', 'pull-up-bar', 'body-only']);
    expect(gym.filter((e) => e.equipment.some((x) => !allowed.has(x)))).toEqual([]);
    expect(gym.map((e) => e.slug)).toContain('pullups');
    const everything = await all(auth, {});
    expect(everything.some((e) => e.equipment.includes('machine'))).toBe(true);

    // Cleared: everything again. Not compared by count: other test files add and remove shared
    // exercises at the same time.
    await http.patch('/api/me').set(auth).send({ gymEquipment: null }).expect(200);
    const cleared = await all(auth, { myGym: true });
    expect(cleared.length).toBeGreaterThan(gym.length);
    expect(cleared.some((e) => e.equipment.includes('machine'))).toBe(true);
  });

  it('strength kinds by default; stretching only when asked', async () => {
    const auth = await register('kinds');
    const plain = await all(auth, {});
    expect(plain.some((e) => e.category === 'stretching' || e.category === 'cardio')).toBe(false);
    const stretching = await all(auth, { category: 'stretching' });
    expect(stretching.length).toBeGreaterThan(50);
    expect(stretching.every((e) => e.category === 'stretching')).toBe(true);
    const both = await search(auth, { category: ['stretching', 'cardio'], limit: 50 });
    expect(new Set(both.items.map((e) => e.category))).toEqual(new Set(['stretching', 'cardio']));
    // Filters by muscle group and level go together with the text.
    const back = await all(auth, { muscleGroup: 'back', level: 'beginner' });
    expect(back.length).toBeGreaterThan(0);

    await http.get('/api/exercises').query({ cursor: 'nope' }).set(auth).expect(400);
    await http.get('/api/exercises').query({ category: 'yoga' }).set(auth).expect(400);
    await http.get('/api/exercises').query({ limit: 500 }).set(auth).expect(400);
  });

  it('the card: by id or slug; an unknown one is 404', async () => {
    const auth = await register('card');
    const bySlug = await http.get('/api/exercises/weighted-pull-up').set(auth).expect(200);
    expect(bySlug.body).toMatchObject({
      id: ex['weighted-pull-up'],
      name: 'Подтягивания с отягощением',
      primaryMuscles: ['lats'],
      bodyweightLoaded: true,
      images: ['exercises/weighted-pull-up/0.webp', 'exercises/weighted-pull-up/1.webp'],
      translationStatus: 'reviewed',
      own: false,
    });
    expect(bySlug.body.steps.length).toBeGreaterThan(1);
    const byId = await http.get(`/api/exercises/${ex['barbell-deadlift']}`).set(auth).expect(200);
    expect(byId.body).toMatchObject({ slug: 'barbell-deadlift', translationStatus: 'machine' });
    const missing = await http.get('/api/exercises/no-such-exercise').set(auth).expect(404);
    expect(missing.body.message).toBe('exercise_not_found');
  });

  it('«Моя история»: the last time and the best 1RM, as in the feed', async () => {
    const auth = await register('history');
    const curl = ex['barbell-curl'];
    const empty = await http.get(`/api/me/exercises/${curl}/history`).set(auth).expect(200);
    expect(empty.body).toEqual({ last: null, bestOneRepMax: null, points: [] });

    await free(auth, curl, [
      { load: 40, reps: 5 },
      { load: 42.5, reps: 3 },
    ]);
    const history = (await http.get(`/api/me/exercises/${curl}/history`).set(auth).expect(200))
      .body;
    const feed = (await http.get('/api/me/workouts').set(auth).expect(200)).body;
    const fed = feed.items[0].exercises[0];
    expect(history.last).toEqual({
      performedOn: feed.items[0].performedOn,
      sets: fed.sets.map((s: { load: number; totalLoad: number; reps: number }) => ({
        load: s.load,
        totalLoad: s.totalLoad,
        reps: s.reps,
      })),
    });
    expect(history.bestOneRepMax).toBeCloseTo(
      Math.max(estimateOneRepMax(40, 5), estimateOneRepMax(42.5, 3)),
    );
    expect(history.points).toHaveLength(1);
  });

  it('a replacement without a text: the same muscles first, the rest after (066)', async () => {
    const auth = await register('replace');
    const bench = ex['bench-press'];
    const page = await search(auth, { similarTo: bench, limit: 50 });
    const first = page.items.slice(0, 10);
    expect(first).toHaveLength(10);
    expect(first.every((e) => e.primaryMuscles.includes('chest'))).toBe(true);
    // Never an exercise of other muscles in front of one with the chest.
    const flags = page.items.map((e) => e.primaryMuscles.includes('chest'));
    const firstOther = flags.indexOf(false);
    if (firstOther >= 0) expect(flags.slice(firstOther)).not.toContain(true);
    // A text puts the usual search back; an unknown id changes nothing.
    const typed = await search(auth, { similarTo: bench, query: 'присед' });
    expect(typed.items.length).toBeGreaterThan(0);
    const plain = await search(auth, { limit: 50 });
    const unknown = await search(auth, { similarTo: randomUUID(), limit: 50 });
    expect(unknown.items.map((e) => e.id)).toEqual(plain.items.map((e) => e.id));
  });
});
