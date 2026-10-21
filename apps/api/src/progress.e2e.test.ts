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
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
/** Local dates are checked against UTC today (−2 / +1 days); UTC today is always inside. */
const localDate = new Date().toISOString().slice(0, 10);
const run = Date.now().toString(36);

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

  /** A new user running streetlifting (strength) with a known pull-up and dip 1RM. */
  const startUser = async (name: string) => {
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
        oneRepMaxes: [
          { exerciseId: ex['weighted-pull-up'], set: { load: 40, reps: 3 } },
          { exerciseId: ex['weighted-dip'], set: { load: 60, reps: 3 } },
        ],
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
            sets: Array.from({ length: e.sets }, () => ({
              load: e.prescribedLoad ?? 20,
              reps: opts.reps?.[e.exercise.slug] ?? e.repsMin,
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
    const probe = await register('probe');
    const list = await http.get('/api/exercises').set(probe).expect(200);
    ex = Object.fromEntries(list.body.map((e: { slug: string; id: string }) => [e.slug, e.id]));
  });

  afterAll(async () => {
    if (created.length) {
      const db = app.get<Db>(DB);
      await db.delete(users).where(inArray(users.id, created));
    }
    await app?.close();
  });

  it('keeps every 1RM change: the initial value plus one point per A session done', async () => {
    const auth = await startUser('three-a');
    const start = await history(auth, 'weighted-pull-up');
    expect(start).toHaveLength(1);
    expect(start[0]).toMatchObject({ source: 'initial', readiness: null, outcome: null });

    // Three weeks of five sessions: A is the pull-up day; the 4th week (deload) is not reached.
    let aSessions = 0;
    // Pull-ups are also B's paused accessory, and any logged lift moves its 1RM: B is logged
    // without them so that only the A sessions count.
    for (let i = 0; i < 15; i++) {
      const done = await logToday(auth, {
        readiness: i % 5 === 0 ? 'orange' : 'green',
        skip: (key) => (key === 'B' ? ['weighted-pull-up'] : []),
      });
      if (done.sessionKey === 'A') aSessions++;
    }
    expect(aSessions).toBe(3);

    const points = await history(auth, 'weighted-pull-up');
    expect(points.map((p) => p.source)).toEqual(['initial', 'workout', 'workout', 'workout']);
    expect(points.slice(1).map((p) => p.outcome)).toEqual(['complete', 'complete', 'complete']);
    expect(points.slice(1).every((p) => p.readiness === 'orange')).toBe(true);
    // Weeks 1–3 of the strength wave.
    expect(points.slice(1).map((p) => p.phase)).toEqual([
      'accumulation',
      'intensification',
      'realization',
    ]);
    for (let i = 1; i < points.length; i++) {
      expect(points[i].value).toBeGreaterThan(points[i - 1].value);
    }

    // The screen shows the same value as GET /me/one-rep-maxes.
    const current = (await http.get('/api/me/one-rep-maxes').set(auth).expect(200)).body.find(
      (r: { exerciseId: string }) => r.exerciseId === ex['weighted-pull-up'],
    );
    expect(points.at(-1)!.value).toBe(current.value);

    const lifts = (await http.get('/api/me/progress/exercises').set(auth).expect(200)).body;
    const pull = lifts.find((l: { exerciseId: string }) => l.exerciseId === ex['weighted-pull-up']);
    expect(pull).toMatchObject({
      oneRepMax: current.value,
      bodyweightLoaded: true,
      main: true,
      points: 4,
    });
    expect(pull.addedOneRepMax).toBeCloseTo(current.value - 80, 1);
    expect(pull.change.kg).toBeCloseTo(current.value - points[0].value, 1);
    expect(lifts[0].main).toBe(true);
  });

  it('shows a miss as a lower point with the "miss" outcome', async () => {
    const auth = await startUser('miss');
    await logToday(auth, { readiness: 'red', reps: { 'weighted-pull-up': 1 } });
    const points = await history(auth, 'weighted-pull-up');
    expect(points).toHaveLength(2);
    expect(points[1]).toMatchObject({ source: 'workout', outcome: 'miss', readiness: 'red' });
    expect(points[1].value).toBeLessThan(points[0].value);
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
      load: expect.any(Number),
      totalLoad: expect.any(Number),
      reps: expect.any(Number),
    });

    const bad = await http
      .get('/api/me/workouts')
      .query({ cursor: 'not-a-cursor' })
      .set(auth)
      .expect(400);
    expect(bad.body.message).toBe('invalid_cursor');
    await http.get('/api/me/workouts').query({ limit: 500 }).set(auth).expect(400);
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
