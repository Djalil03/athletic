/**
 * End-to-end: a workout is recorded exactly once per clientId, even when the same request arrives
 * twice at the same time, and its date is the athlete's local date as sent (task 007). The users
 * this test creates are removed in afterAll. Needs a migrated + seeded database (DATABASE_URL);
 * skipped otherwise.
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
// Unique per file: e2e files run in parallel, Date.now() alone can repeat across them.
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

interface Planned {
  sessionExerciseId: string;
  exercise: { id: string };
  sets: number;
  repsMin: number;
  prescribedLoad: number | null;
}

describe.skipIf(!hasDb)('reliable logging', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let ex: Record<string, string>;
  const created: string[] = [];

  const register = async (name: string) => {
    const reg = await http
      .post('/api/auth/register')
      .send({ email: `e2e-${name}-${run}@example.com`, password: 'password123', displayName: name })
      .expect(201);
    created.push(reg.body.user.id);
    return { authorization: `Bearer ${reg.body.accessToken}` };
  };

  const startUser = async (name: string, withOneRepMax = true) => {
    const auth = await register(name);
    const programs = await http.get('/api/programs').set(auth).expect(200);
    const street = programs.body.find((p: { slug: string }) => p.slug === 'streetlifting');
    await http
      .post('/api/me/programs')
      .set(auth)
      .send({
        programId: street.id,
        variant: 'strength',
        startedOn: day(0),
        bodyweightKg: 80,
        oneRepMaxes: withOneRepMax
          ? [{ exerciseId: ex['weighted-pull-up'], set: { load: 40, reps: 3 } }]
          : [],
      })
      .expect(201);
    return auth;
  };

  /** Today's session done as planned, as the body of POST /me/workouts. */
  const workoutBody = async (auth: { authorization: string }, clientId = randomUUID()) => {
    const today = (await http.get('/api/me/today').set(auth).expect(200)).body;
    return {
      clientId,
      userProgramId: today.userProgram.id,
      sessionId: today.sessionId,
      readiness: 'green',
      performedOn: day(0),
      exercises: (today.exercises as Planned[]).map((e) => ({
        sessionExerciseId: e.sessionExerciseId,
        exerciseId: e.exercise.id,
        sets: Array.from({ length: e.sets }, () => ({
          load: e.prescribedLoad ?? 20,
          reps: e.repsMin,
        })),
      })),
    };
  };

  const pullUpHistory = async (auth: { authorization: string }) =>
    (
      await http
        .get('/api/me/progress/one-rep-max')
        .query({ exerciseId: ex['weighted-pull-up'] })
        .set(auth)
        .expect(200)
    ).body as unknown[];

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    const probe = await register('probe');
    const list = await http.get('/api/exercises').set(probe).expect(200);
    ex = Object.fromEntries(list.body.map((e: { slug: string; id: string }) => [e.slug, e.id]));
  });

  afterAll(async () => {
    if (created.length) await app.get<Db>(DB).delete(users).where(inArray(users.id, created));
    await app?.close();
  });

  it('records one workout when the same request arrives twice at once', async () => {
    // No pull-up 1RM yet: this session sets it — one history point, two if it were recorded twice.
    const auth = await startUser('twice', false);
    const body = await workoutBody(auth);
    const [a, b] = await Promise.all([
      http.post('/api/me/workouts').set(auth).send(body),
      http.post('/api/me/workouts').set(auth).send(body),
    ]);
    // One recorded (201), the other waited for it and got the same answer back (200).
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(a.body).toEqual(b.body);

    const feed = (await http.get('/api/me/workouts').set(auth).expect(200)).body;
    expect(feed.items).toHaveLength(1);
    expect(await pullUpHistory(auth)).toHaveLength(1); // set by this session, once
    const next = (await http.get('/api/me/today').set(auth).expect(200)).body;
    expect(next.sessionKey).toBe('B'); // moved on by one session

    // A late retry still gets the same answer and writes nothing.
    const late = await http.post('/api/me/workouts').set(auth).send(body).expect(200);
    expect(late.body).toEqual(a.body);
    expect((await http.get('/api/me/workouts').set(auth).expect(200)).body.items).toHaveLength(1);
  });

  it('accepts one of two different workouts for the same session', async () => {
    const auth = await startUser('race');
    const first = await workoutBody(auth);
    const second = { ...first, clientId: randomUUID() };
    const [a, b] = await Promise.all([
      http.post('/api/me/workouts').set(auth).send(first),
      http.post('/api/me/workouts').set(auth).send(second),
    ]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([201, 400]);
    const refused = a.status === 400 ? a : b;
    expect(refused.body.message).toBe('not_the_current_session');
    expect((await http.get('/api/me/workouts').set(auth).expect(200)).body.items).toHaveLength(1);
  });

  it('refuses a clientId reused for another session', async () => {
    const auth = await startUser('reuse');
    const a = await workoutBody(auth);
    await http.post('/api/me/workouts').set(auth).send(a).expect(201);
    const b = await workoutBody(auth, a.clientId); // session B, the key of A
    const res = await http.post('/api/me/workouts').set(auth).send(b).expect(409);
    expect(res.body.message).toBe('client_id_reused');
  });

  it('keeps the local date as sent and refuses dates outside the window', async () => {
    const auth = await startUser('dates');
    const body = { ...(await workoutBody(auth)), performedOn: day(-2) };
    for (const performedOn of [day(-3), day(2), '2026-01-01']) {
      const res = await http
        .post('/api/me/workouts')
        .set(auth)
        .send({ ...body, performedOn, clientId: randomUUID() })
        .expect(400);
      expect(res.body.message).toBe('performed_on_out_of_range');
    }
    await http.post('/api/me/workouts').set(auth).send(body).expect(201);
    const feed = (await http.get('/api/me/workouts').set(auth).expect(200)).body;
    expect(feed.items[0].performedOn).toBe(day(-2));

    const weight = await http
      .post('/api/me/body-metrics')
      .set(auth)
      .send({ weightKg: 80, measuredOn: day(-5) })
      .expect(400);
    expect(weight.body.message).toBe('performed_on_out_of_range');
    await http
      .post('/api/me/body-metrics')
      .set(auth)
      .send({ weightKg: 80, measuredOn: day(1) })
      .expect(204);
    // Without a date at all: the class-validator 400.
    await http.post('/api/me/body-metrics').set(auth).send({ weightKg: 80 }).expect(400);
    await http
      .post('/api/me/workouts')
      .set(auth)
      .send({ ...body, performedOn: undefined, clientId: randomUUID() })
      .expect(400);
    await http
      .post('/api/me/workouts')
      .set(auth)
      .send({ ...body, performedOn: `${day(0)}T10:00:00Z`, clientId: randomUUID() })
      .expect(400);
  });
});
