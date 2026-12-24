/**
 * End-to-end: the progress screen's data (task 003) — 1RM history with readiness and phase,
 * lifts with history, body weight by day, the workout feed page by page. The users this test
 * creates are removed in afterAll. Needs a migrated + seeded database (DATABASE_URL); skipped
 * otherwise.
 */
import { randomUUID } from 'node:crypto';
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
/** Local dates are checked against UTC today (−2 / +1 days); UTC today is always inside. */
const localDate = new Date().toISOString().slice(0, 10);
// Unique per file: e2e files run in parallel, Date.now() alone can repeat across them.
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;

interface Planned {
  sessionExerciseId: string;
  exercise: { id: string; slug: string };
  sets: number;
  repsMin: number;
  prescribedLoad: number | null;
}

describe.skipIf(!hasDb)('progress', () => {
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

  /** A new user running streetlifting (strength), by default with a known pull-up and dip 1RM. */
  const startUser = async (name: string, withOneRepMaxes = true) => {
    const auth = await register(name);
    const programs = await http.get('/api/programs').set(auth).expect(200);
    const street = programs.body.find((p: { slug: string }) => p.slug === 'streetlifting');
    await http
      .post('/api/me/programs')
      .set(auth)
      .send({
        startedOn: localDate,
        programId: street.id,
        variant: 'strength',
        bodyweightKg: 80,
        oneRepMaxes: withOneRepMaxes
          ? [
              { exerciseId: ex['weighted-pull-up'], set: { load: 40, reps: 3 } },
              { exerciseId: ex['weighted-dip'], set: { load: 60, reps: 3 } },
            ]
          : [],
      })
      .expect(201);
    return auth;
  };

  /**
   * Logs today's session: every planned set at the prescribed load; `reps` overrides per slug,
   * `skip` leaves exercises out (by session key → slugs).
   */
  const logToday = async (
    auth: { authorization: string },
    opts: {
      readiness?: string;
      reps?: Record<string, number>;
      /** Reps of each set, by slug (overrides reps). */
      repsBySet?: Record<string, number[]>;
      skip?: (sessionKey: string) => string[];
    } = {},
  ) => {
    const today = (await http.get('/api/me/today').set(auth).expect(200)).body;
    const skipped = opts.skip?.(today.sessionKey) ?? [];
    await http
      .post('/api/me/workouts')
      .set(auth)
      .send({
        clientId: randomUUID(),
        performedOn: localDate,
        userProgramId: today.userProgram.id,
        sessionId: today.sessionId,
        readiness: opts.readiness ?? 'green',
        exercises: (today.exercises as Planned[])
          .filter((e) => !skipped.includes(e.exercise.slug))
          .map((e) => ({
            sessionExerciseId: e.sessionExerciseId,
            exerciseId: e.exercise.id,
            sets: Array.from({ length: e.sets }, (_, i) => ({
              load: e.prescribedLoad ?? 20,
              reps:
                opts.repsBySet?.[e.exercise.slug]?.[i] ?? opts.reps?.[e.exercise.slug] ?? e.repsMin,
            })),
          })),
      })
      .expect(201);
    return today as { sessionKey: string };
  };

  const history = async (auth: { authorization: string }, slug: string) =>
    (
      await http
        .get('/api/me/progress/one-rep-max')
        .query({ exerciseId: ex[slug] })
        .set(auth)
        .expect(200)
    ).body as {
      value: number;
      source: string;
      outcome: string | null;
      readiness: string | null;
      phase: string | null;
    }[];

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    ex = await exerciseIds(app);
  });

  afterAll(async () => {
    if (created.length) {
      const db = app.get<Db>(DB);
      await db.delete(users).where(inArray(users.id, created));
    }
    await app?.close();
  });

  /** The pull-up / dip 1RM as GET /me/one-rep-maxes has it (null when there is none). */
  const oneRepMaxOf = async (auth: { authorization: string }, slug: string) =>
    (
      (await http.get('/api/me/one-rep-maxes').set(auth).expect(200)).body as {
        exerciseId: string;
        value: number;
      }[]
    ).find((r) => r.exerciseId === ex[slug])?.value ?? null;

  it('inside a block the 1RM stays: four weeks of A and B to plan add no points (task 009)', async () => {
    const auth = await startUser('block');
    const [pull, dip] = [
      await oneRepMaxOf(auth, 'weighted-pull-up'),
      await oneRepMaxOf(auth, 'weighted-dip'),
    ];
    // Four weeks × five sessions: A and B four times each, the last week a deload.
    const keys: string[] = [];
    for (let i = 0; i < 20; i++) keys.push((await logToday(auth)).sessionKey);
    expect(keys.filter((k) => k === 'A')).toHaveLength(4);
    expect(keys.filter((k) => k === 'B')).toHaveLength(4);

    expect(await oneRepMaxOf(auth, 'weighted-pull-up')).toBe(pull);
    expect(await oneRepMaxOf(auth, 'weighted-dip')).toBe(dip);
    for (const slug of ['weighted-pull-up', 'weighted-dip']) {
      expect((await history(auth, slug)).map((p) => p.source)).toEqual(['initial']);
    }

    const lifts = (await http.get('/api/me/progress/exercises').set(auth).expect(200)).body;
    const pullUp = lifts.find(
      (l: { exerciseId: string }) => l.exerciseId === ex['weighted-pull-up'],
    );
    expect(pullUp).toMatchObject({
      oneRepMax: pull,
      bodyweightLoaded: true,
      main: true,
      points: 1,
    });
    expect(pullUp.addedOneRepMax).toBeCloseTo(pull! - 80, 1);
    expect(pullUp.change).toBeNull();
    expect(lifts[0].main).toBe(true);
  });

  it('a 5-rep miss on a main lift is recorded as a fact, the 1RM stays', async () => {
    const auth = await startUser('miss');
    const before = await oneRepMaxOf(auth, 'weighted-pull-up');
    // Pull-ups 3 × 6–8: 6, 4, 3 → 5 reps short.
    await logToday(auth, { readiness: 'red', repsBySet: { 'weighted-pull-up': [6, 4, 3] } });
    expect(await oneRepMaxOf(auth, 'weighted-pull-up')).toBe(before);
    expect(await history(auth, 'weighted-pull-up')).toHaveLength(1);
    const feed = (await http.get('/api/me/workouts').set(auth).expect(200)).body;
    expect(feed.items[0].exercises[0]).toMatchObject({
      exerciseId: ex['weighted-pull-up'],
      outcome: 'miss',
      missedReps: 5,
      oneRepMaxBefore: before,
      oneRepMaxAfter: before,
    });
  });

  it('a miss on the paused dips in A leaves the dip 1RM', async () => {
    const auth = await startUser('paused');
    const before = await oneRepMaxOf(auth, 'weighted-dip');
    await logToday(auth, { reps: { 'weighted-dip': 1 } });
    expect(await oneRepMaxOf(auth, 'weighted-dip')).toBe(before);
    const feed = (await http.get('/api/me/workouts').set(auth).expect(200)).body;
    const dips = feed.items[0].exercises.find(
      (e: { exerciseId: string }) => e.exerciseId === ex['weighted-dip'],
    );
    expect(dips).toMatchObject({ outcome: 'miss', oneRepMaxAfter: before });
  });

  it('a first session sets the 1RM of a main lift, not of an accessory', async () => {
    const auth = await startUser('first', false);
    await logToday(auth); // A: pull-ups main, dips a paused accessory, no 1RMs yet
    expect(await oneRepMaxOf(auth, 'weighted-pull-up')).toBeGreaterThan(0);
    expect((await history(auth, 'weighted-pull-up')).map((p) => p.source)).toEqual(['workout']);
    expect(await oneRepMaxOf(auth, 'weighted-dip')).toBeNull();
    expect(await history(auth, 'weighted-dip')).toEqual([]);
  });

  it('returns body weight by day and uses the new one for today at once', async () => {
    const auth = await startUser('weight');
    const pullBefore = (await http.get('/api/me/today').set(auth).expect(200)).body.exercises[0];

    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    await http
      .post('/api/me/body-metrics')
      .set(auth)
      .send({ weightKg: 81, measuredOn: yesterday })
      .expect(204);
    // Today's entry replaces the 80 from the start (one value per day, the last one).
    await http
      .post('/api/me/body-metrics')
      .set(auth)
      .send({ weightKg: 79.5, measuredOn: localDate })
      .expect(204);
    const all = (await http.get('/api/me/body-metrics').set(auth).expect(200)).body;
    expect(all.map((m: { weightKg: number }) => m.weightKg)).toEqual([81, 79.5]);
    const oneDay = (
      await http
        .get('/api/me/body-metrics')
        .query({ from: yesterday, to: yesterday })
        .set(auth)
        .expect(200)
    ).body;
    expect(oneDay).toEqual([{ measuredOn: yesterday, weightKg: 81 }]);

    const pullAfter = (await http.get('/api/me/today').set(auth).expect(200)).body.exercises[0];
    // Today is planned on the new body weight: added weight = total − 79,5 (rounded to 1,25 kg,
    // so a 0,5 kg change may leave the added weight itself the same).
    const todayAfter = (await http.get('/api/me/today').set(auth).expect(200)).body;
    expect(todayAfter.bodyweightKg).toBe(79.5);
    expect(pullAfter.prescribedLoad).toBeCloseTo(pullAfter.totalLoad - 79.5, 5);
    expect(pullBefore.prescribedLoad).toBeCloseTo(pullBefore.totalLoad - 80, 5);

    await http.get('/api/me/body-metrics').query({ from: 'yesterday' }).set(auth).expect(400);
  });

  it('pages the workout feed, newest first, with sets and outcomes', async () => {
    const auth = await startUser('feed');
    for (let i = 0; i < 5; i++) await logToday(auth);

    const first = (await http.get('/api/me/workouts').query({ limit: 2 }).set(auth).expect(200))
      .body;
    expect(first.items).toHaveLength(2);
    expect(first.nextCursor).toEqual(expect.any(String));
    const seen = [...first.items];
    let cursor: string | null = first.nextCursor;
    while (cursor) {
      const page = (
        await http.get('/api/me/workouts').query({ limit: 2, cursor }).set(auth).expect(200)
      ).body;
      seen.push(...page.items);
      cursor = page.nextCursor;
    }
    expect(seen).toHaveLength(5);
    expect(new Set(seen.map((w: { id: string }) => w.id)).size).toBe(5);
    // Newest first: the last logged session (Arm 2) leads, the first (A) closes the feed.
    expect(seen.at(-1)).toMatchObject({
      phase: 'accumulation',
      block: 0,
      week: 0,
      readiness: 'green',
    });
    const a = seen.at(-1);
    expect(a.sessionName).toEqual(expect.any(String));
    expect(a.exercises[0]).toMatchObject({ name: expect.any(String), outcome: 'complete' });
    // In the order logged, each with its own sets: A is pull-ups (3 sets), then paused dips.
    expect(a.exercises.slice(0, 2).map((e: { exerciseId: string }) => e.exerciseId)).toEqual([
      ex['weighted-pull-up'],
      ex['weighted-dip'],
    ]);
    expect(a.exercises[0].sets).toHaveLength(3);
    expect(a.exercises[0].sets[0]).toEqual({
      id: expect.any(String),
      load: expect.any(Number),
      totalLoad: expect.any(Number),
      reps: expect.any(Number),
      restSeconds: null,
      kind: 'working',
    });

    // One workout, the same line as in the feed, to correct it (task 022).
    expect((await http.get(`/api/me/workouts/${a.id}`).set(auth).expect(200)).body).toEqual(a);
    const missing = await http
      .get('/api/me/workouts/00000000-0000-4000-8000-000000000000')
      .set(auth)
      .expect(404);
    expect(missing.body.message).toBe('workout_not_found');
    const other = await register('other-feed');
    await http.get(`/api/me/workouts/${a.id}`).set(other).expect(404);

    const bad = await http
      .get('/api/me/workouts')
      .query({ cursor: 'not-a-cursor' })
      .set(auth)
      .expect(400);
    expect(bad.body.message).toBe('invalid_cursor');
    await http.get('/api/me/workouts').query({ limit: 500 }).set(auth).expect(400);
  });

  it('without a programme the lift done most often in 90 days opens the list (066)', async () => {
    const auth = await register('frequent');
    for (const slug of ['barbell-curl', 'bench-press'])
      await http
        .put('/api/me/one-rep-maxes')
        .set(auth)
        .send({ exerciseId: ex[slug], set: { load: 40, reps: 5 } })
        .expect(200);
    const free = (slug: string, performedOn: string) =>
      http
        .post('/api/me/workouts')
        .set(auth)
        .send({
          clientId: randomUUID(),
          performedOn,
          kind: 'free',
          exercises: [{ exerciseId: ex[slug], sets: [{ load: 40, reps: 5 }] }],
        })
        .expect(201);
    // The curl has the longer history (set first), the bench was done in more workouts.
    await free('barbell-curl', localDate);
    await free('bench-press', localDate);
    await free('bench-press', new Date(Date.now() - 86_400_000).toISOString().slice(0, 10));
    const lifts = (await http.get('/api/me/progress/exercises').set(auth).expect(200)).body;
    expect(lifts.map((l: { exerciseId: string }) => l.exerciseId)).toEqual([
      ex['bench-press'],
      ex['barbell-curl'],
    ]);
    expect(lifts[0]).not.toHaveProperty('recent');
  });

  it('is empty for a user without history and refuses anonymous requests', async () => {
    const auth = await register('empty');
    expect((await http.get('/api/me/progress/exercises').set(auth).expect(200)).body).toEqual([]);
    expect((await http.get('/api/me/workouts').set(auth).expect(200)).body).toEqual({
      items: [],
      nextCursor: null,
    });
    await http.get('/api/me/progress/exercises').expect(401);
    await http.get('/api/me/progress/one-rep-max').query({ exerciseId: 'x' }).set(auth).expect(400);
  });
});
