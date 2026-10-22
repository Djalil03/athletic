// Task 028: «Своё упражнение» — made by an athlete, seen only by them, published by the admin.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { exercises, users, workouts } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = Date.now().toString(36);
const localDate = new Date().toISOString().slice(0, 10);
type Auth = Record<string, string>;

describe.skipIf(!hasDb)('own exercises', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  const created: string[] = [];
  const published: string[] = [];

  const register = async (name: string) => {
    const email = `e2e-${name}-${run}@example.com`;
    const reg = await http
      .post('/api/auth/register')
      .send({ email, password: 'password123', displayName: name })
      .expect(201);
    created.push(reg.body.user.id);
    return {
      id: reg.body.user.id as string,
      email,
      auth: { authorization: `Bearer ${reg.body.accessToken}` } as Auth,
    };
  };
  const search = async (auth: Auth, query: string) =>
    (await http.get('/api/exercises').query({ query }).set(auth).expect(200)).body.items as {
      id: string;
      own: boolean;
    }[];

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
  });

  afterAll(async () => {
    if (db) {
      // Users first: their workouts and sets go with them; published exercises have no owner
      // any more, so they go by id after.
      // Their workouts before the users: a user's own exercise with logged sets cannot go first.
      if (created.length) {
        await db.delete(workouts).where(inArray(workouts.userId, created));
        await db.delete(users).where(inArray(users.id, created));
      }
      if (published.length) await db.delete(exercises).where(inArray(exercises.id, published));
    }
    await app?.close();
  });

  it('made by one athlete, seen by them only; checked per field', async () => {
    const author = await register('author');
    const other = await register('other');
    const name = `Тяга в кроссовере одной рукой ${run}`;
    const made = await http
      .post('/api/me/exercises')
      .set(author.auth)
      .send({ name, primaryMuscle: 'lats', equipment: ['cable'] })
      .expect(201);
    expect(made.body).toMatchObject({
      name,
      primaryMuscles: ['lats'],
      equipment: ['cable'],
      own: true,
      translationStatus: 'reviewed',
      similarTo: null,
    });

    expect((await search(author.auth, name)).map((e) => e.id)).toContain(made.body.id);
    expect((await search(author.auth, name)).find((e) => e.id === made.body.id)?.own).toBe(true);
    expect((await search(other.auth, name)).map((e) => e.id)).not.toContain(made.body.id);
    await http.get(`/api/exercises/${made.body.id}`).set(other.auth).expect(404);
    await http
      .patch(`/api/me/exercises/${made.body.id}`)
      .set(other.auth)
      .send({ name: 'x' })
      .expect(404);

    const bad = await http
      .post('/api/me/exercises')
      .set(author.auth)
      .send({ name: ' ', primaryMuscle: 'wings', equipment: ['spaceship'] })
      .expect(400);
    expect(bad.body.message).toBe('invalid_exercise');
    expect(bad.body.details).toEqual(
      expect.arrayContaining([
        { path: 'name', code: 'required' },
        { path: 'primaryMuscle', code: 'unknown_value' },
        { path: 'equipment', code: 'unknown_value' },
      ]),
    );
  });

  it('works in a workout and its history; with history it is hidden, not deleted', async () => {
    const author = await register('history');
    const made = (
      await http
        .post('/api/me/exercises')
        .set(author.auth)
        .send({ name: `Жим в хаммере ${run}`, primaryMuscle: 'chest', bodyweightLoaded: false })
        .expect(201)
    ).body;
    await http
      .post('/api/me/workouts')
      .set(author.auth)
      .send({
        clientId: randomUUID(),
        performedOn: localDate,
        kind: 'free',
        exercises: [{ exerciseId: made.id, sets: [{ load: 60, reps: 10 }] }],
      })
      .expect(201);
    const history = await http
      .get(`/api/me/exercises/${made.id}/history`)
      .set(author.auth)
      .expect(200);
    expect(history.body.last.sets).toEqual([{ load: 60, totalLoad: 60, reps: 10 }]);
    // No 1RM from it: an own exercise is like one added during a workout (016).
    const maxes = (await http.get('/api/me/one-rep-maxes').set(author.auth).expect(200)).body as {
      exerciseId: string;
    }[];
    expect(maxes.map((m) => m.exerciseId)).not.toContain(made.id);

    const refused = await http.delete(`/api/me/exercises/${made.id}`).set(author.auth).expect(409);
    expect(refused.body.message).toBe('exercise_in_use');
    await http
      .patch(`/api/me/exercises/${made.id}`)
      .set(author.auth)
      .send({ hidden: true })
      .expect(200);
    expect((await search(author.auth, `Жим в хаммере ${run}`)).map((e) => e.id)).not.toContain(
      made.id,
    );
    await http.get(`/api/exercises/${made.id}`).set(author.auth).expect(200);

    const unused = (
      await http
        .post('/api/me/exercises')
        .set(author.auth)
        .send({ name: `Лишнее ${run}`, primaryMuscle: 'core' })
        .expect(201)
    ).body;
    await http.delete(`/api/me/exercises/${unused.id}`).set(author.auth).expect(204);
    await http.get(`/api/exercises/${unused.id}`).set(author.auth).expect(404);
  });

  it('«Есть в каталоге»: an own exercise named like a shared one points at it', async () => {
    const author = await register('similar');
    const made = (
      await http
        .post('/api/me/exercises')
        .set(author.auth)
        .send({ name: 'Жим штанги лёжа', primaryMuscle: 'chest' })
        .expect(201)
    ).body;
    expect(made.similarTo).toMatchObject({ slug: 'bench-press' });
  });

  it('the admin lists them with the author and moves one into the catalogue', async () => {
    const author = await register('to-publish');
    const other = await register('reader');
    const adminUser = await register('own-admin');
    await db.update(users).set({ role: 'admin' }).where(eq(users.id, adminUser.id));
    const login = await http
      .post('/api/auth/login')
      .send({ email: adminUser.email, password: 'password123' })
      .expect(200);
    const admin = { authorization: `Bearer ${login.body.accessToken}` };

    const name = `Тяга в кроссовере сидя ${run}`;
    const made = (
      await http
        .post('/api/me/exercises')
        .set(author.auth)
        .send({ name, primaryMuscle: 'upper-back', equipment: ['cable'] })
        .expect(201)
    ).body;
    await http
      .post('/api/me/workouts')
      .set(author.auth)
      .send({
        clientId: randomUUID(),
        performedOn: localDate,
        kind: 'free',
        exercises: [{ exerciseId: made.id, sets: [{ load: 40, reps: 12 }] }],
      })
      .expect(201);

    await http.get('/api/admin/exercises').query({ source: 'user' }).set(author.auth).expect(403);
    const list = (
      await http.get('/api/admin/exercises').query({ source: 'user' }).set(admin).expect(200)
    ).body as { id: string; owner: { email: string }; workouts: number; source: string }[];
    expect(list.find((e) => e.id === made.id)).toMatchObject({
      owner: { email: author.email },
      workouts: 1,
      source: 'user',
    });

    const moved = await http.post(`/api/admin/exercises/${made.id}/publish`).set(admin).expect(200);
    published.push(made.id);
    expect(moved.body).toMatchObject({ id: made.id, source: 'athletic' });
    expect(moved.body.translations.map((t: { locale: string }) => t.locale).sort()).toEqual([
      'en',
      'kk',
      'ru',
    ]);
    expect(
      moved.body.translations.filter((t: { status: string }) => t.status === 'machine'),
    ).toHaveLength(2);
    // Everyone finds it now; the author's history is where it was.
    expect((await search(other.auth, name)).map((e) => e.id)).toContain(made.id);
    const history = await http
      .get(`/api/me/exercises/${made.id}/history`)
      .set(author.auth)
      .expect(200);
    expect(history.body.last.sets).toEqual([{ load: 40, totalLoad: 40, reps: 12 }]);
    await http.post(`/api/admin/exercises/${made.id}/publish`).set(admin).expect(404);
  });
});
