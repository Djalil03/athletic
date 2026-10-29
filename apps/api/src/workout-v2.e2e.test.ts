/**
 * End-to-end: workout v2 (task 048, SPEC app-v2 W6, W8, H1, H5) — warm-up sets are stored apart
 * and count for nothing, a set above the best estimate is a record (none the first time, gone
 * after a correction down), today's plan brings the warm-up, the rest target and the duration,
 * the summary and the calendar agree with the feed. A one-session copy of «Фулбади A» (squat,
 * then bench, double 3×8–12) stands in for the seeded one, which is not published. The users and
 * the test programme are removed in afterAll. Needs a migrated + seeded database (DATABASE_URL);
 * skipped otherwise.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { exerciseIds } from './exercise-ids.test-helpers.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { programs, setLogs, users, workouts } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
const localDate = new Date().toISOString().slice(0, 10);

interface Planned {
  sessionExerciseId: string;
  exercise: { id: string; slug: string };
  prescribedLoad: number | null;
  restTarget: number;
  autoWarmup: { load: number; reps: number }[] | null;
  bestOneRepMaxBefore: number | null;
}
interface Today {
  sessionId: string;
  userProgram: { id: string };
  durationMinutes: number;
  exercises: Planned[];
}
interface Result {
  exerciseId: string;
  nextLoad: number | null;
  suggestion: string | null;
  isPr: boolean;
}
interface Logged {
  workoutId: string;
  tonnage: number;
  durationMinutes: number | null;
  records: { exerciseId: string; oneRepMax: number }[];
  results: Result[];
}
interface FeedItem {
  id: string;
  kind: 'program' | 'free' | 'skip';
  tonnage: number;
  exercises: { exerciseId: string; isPr: boolean; sets: { id: string; kind: string }[] }[];
}
type Auth = { authorization: string };
type Set = { load: number; reps: number; kind?: 'working' | 'warmup' };

describe.skipIf(!hasDb)('workout v2: warm-up, records, summary, calendar', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  let ex: Record<string, string>;
  let programId: string;
  const created: string[] = [];

  const register = async (name: string) => {
    const reg = await http
      .post('/api/auth/register')
      .send({ email: `e2e-${name}-${run}@example.com`, password: 'password123', displayName: name })
      .expect(201);
    created.push(reg.body.user.id);
    return {
      auth: { authorization: `Bearer ${reg.body.accessToken}` },
      id: reg.body.user.id as string,
    };
  };
  const start = async (name: string) => {
    const user = await register(name);
    await http
      .post('/api/me/programs')
      .set(user.auth)
      .send({ programId, variant: 'mass', startedOn: localDate, bodyweightKg: 80 })
      .expect(201);
    return user;
  };
  const today = async (auth: Auth) =>
    (await http.get('/api/me/today').set(auth).expect(200)).body as Today;
  const warmup = (...sets: [number, number][]): Set[] =>
    sets.map(([load, reps]) => ({ load, reps, kind: 'warmup' }));
  const work = (load: number, ...reps: number[]): Set[] => reps.map((r) => ({ load, reps: r }));
  /** Logs today's session: squat sets, then bench sets. */
  const log = async (auth: Auth, squat: Set[], bench: Set[]) => {
    const day = await today(auth);
    const [s, b] = day.exercises;
    const res = await http
      .post('/api/me/workouts')
      .set(auth)
      .send({
        clientId: randomUUID(),
        performedOn: localDate,
        userProgramId: day.userProgram.id,
        sessionId: day.sessionId,
        readiness: 'green',
        startedAt: new Date(Date.now() - 50 * 60_000).toISOString(),
        exercises: [
          { sessionExerciseId: s.sessionExerciseId, exerciseId: s.exercise.id, sets: squat },
          { sessionExerciseId: b.sessionExerciseId, exerciseId: b.exercise.id, sets: bench },
        ],
      })
      .expect(201);
    return res.body as Logged;
  };
  const feed = async (auth: Auth) =>
    (await http.get('/api/me/workouts?limit=50').set(auth).expect(200)).body.items as FeedItem[];

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
    ex = await exerciseIds(app);
    const a = await register('v2-admin');
    await db.update(users).set({ role: 'admin' }).where(eq(users.id, a.id));
    const login = await http
      .post('/api/auth/login')
      .send({ email: `e2e-v2-admin-${run}@example.com`, password: 'password123' })
      .expect(200);
    const admin = { authorization: `Bearer ${login.body.accessToken}` };
    const slot = (slug: string, sets: number) => ({
      exerciseId: ex[slug],
      role: 'main',
      alternativeIds: [],
      groupId: null,
      rules: { mass: { type: 'double', sets, repsMin: 8, repsMax: 12 } },
      modifiers: null,
    });
    const res = await http
      .post('/api/admin/programs')
      .set(admin)
      .send({
        slug: `e2e-fullbody-a-${run}`,
        tier: 'base',
        sport: 'test',
        variants: ['mass'],
        weeksPerBlock: 12,
        blocks: 12,
        progression: { mass: { type: 'double' } },
        translations: [{ locale: 'ru', name: 'Фулбади A', description: null }],
        sessions: [
          {
            key: 'A',
            translations: [{ locale: 'ru', name: 'Тренировка A' }],
            exercises: [slot('back-squat', 3), slot('bench-press', 4)],
          },
        ],
      })
      .expect(201);
    programId = res.body.id as string;
  });

  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    if (programId) await db.delete(programs).where(eq(programs.id, programId));
    await app?.close();
  });

  it('the warm-up is stored apart and counts for nothing; today brings it for the squat', async () => {
    const { auth, id } = await start('v2-warmup');
    const first = await today(auth);
    // No weight yet: nothing to warm up for, but the rest target and the duration are there.
    expect(first.exercises[0]).toMatchObject({ autoWarmup: null, bestOneRepMaxBefore: null });
    expect(first.exercises[0].restTarget).toBeGreaterThan(0);
    expect(first.durationMinutes).toBeGreaterThan(0);

    const one = await log(
      auth,
      [...warmup([20, 10], [30, 5], [40, 3]), ...work(50, 12, 12, 12)],
      work(40, 12, 12, 12, 12),
    );
    // 50 × 36 + 40 × 48: the warm-up is not lifted work.
    expect(one.tonnage).toBe(3720);
    expect(one.durationMinutes).toBe(50);
    expect(one.records).toEqual([]);
    expect(one.results[0]).toMatchObject({ nextLoad: 50, suggestion: 'start', isPr: false });

    const kinds = await db
      .select({ kind: setLogs.kind })
      .from(setLogs)
      .innerJoin(workouts, eq(workouts.id, setLogs.workoutId))
      .where(and(eq(workouts.userId, id), eq(setLogs.exerciseId, ex['back-squat'])))
      .orderBy(setLogs.position, setLogs.setIndex);
    expect(kinds.map((k) => k.kind)).toEqual([
      'warmup',
      'warmup',
      'warmup',
      'working',
      'working',
      'working',
    ]);

    // All work at the top: the weight goes up; a 40 × 3 warm-up would have held it back.
    const two = await log(
      auth,
      [...warmup([20, 10], [30, 5], [40, 3]), ...work(50, 12, 12, 12)],
      work(40, 12, 12, 12, 12),
    );
    expect(two.results[0]).toMatchObject({ suggestion: 'increase', nextLoad: 55 });
    // The 1RM the first session set is that of 50 × 12 (Epley, Brzycki, Lombardi), warm-up aside.
    const maxes = (await http.get('/api/me/one-rep-maxes').set(auth).expect(200)).body as {
      exerciseId: string;
      value: number;
    }[];
    expect(maxes.find((m) => m.exerciseId === ex['back-squat'])?.value).toBe(68.7);

    const next = await today(auth);
    const [squat, bench] = next.exercises;
    expect(squat.prescribedLoad).toBe(55);
    expect(squat.autoWarmup).toMatchObject([
      { load: 20, reps: 10 },
      { load: 30, reps: 5 },
      { load: 40, reps: 3 },
    ]);
    expect(squat.bestOneRepMaxBefore).toBeGreaterThan(0);
    // Only the first exercise of the workout warms up by itself.
    expect(bench.prescribedLoad).toBe(42.5);
    expect(bench.autoWarmup).toBeNull();
    expect(next.durationMinutes).toBeGreaterThan(0);
  });

  it('a set above the best estimate is a record; none the first time; a correction down takes it away', async () => {
    const { auth } = await start('v2-record');
    const one = await log(auth, work(50, 12, 12, 12), work(40, 12, 12, 12, 12));
    expect(one.records).toEqual([]);
    expect(one.results.map((r) => r.isPr)).toEqual([false, false]);

    // Squat up; a heavy warm-up single on the bench is not a record.
    const two = await log(auth, work(55, 12, 12, 12), [
      ...warmup([100, 1]),
      ...work(40, 10, 10, 10, 10),
    ]);
    expect(two.records).toEqual([{ exerciseId: ex['back-squat'], oneRepMax: expect.any(Number) }]);
    expect(two.records[0].oneRepMax).toBeGreaterThan(70);
    expect(two.results.map((r) => r.isPr)).toEqual([true, false]);
    let item = (await feed(auth)).find((w) => w.id === two.workoutId);
    expect(item?.exercises.map((e) => e.isPr)).toEqual([true, false]);

    const squatSets = item?.exercises[0].sets ?? [];
    await http
      .patch(`/api/me/workouts/${two.workoutId}`)
      .set(auth)
      .send({ sets: squatSets.map((s) => ({ setLogId: s.id, load: 45, reps: 12 })) })
      .expect(200);
    item = (await feed(auth)).find((w) => w.id === two.workoutId);
    expect(item?.exercises.map((e) => e.isPr)).toEqual([false, false]);

    // And back up: a record again.
    await http
      .patch(`/api/me/workouts/${two.workoutId}`)
      .set(auth)
      .send({ sets: squatSets.map((s) => ({ setLogId: s.id, load: 60, reps: 12 })) })
      .expect(200);
    item = (await feed(auth)).find((w) => w.id === two.workoutId);
    expect(item?.exercises[0].isPr).toBe(true);
  });

  it('free workouts keep their records in the feed; a correction or a delete restates the later ones (task 058)', async () => {
    const { auth } = await register('v2-free-record');
    const free = async (load: number) =>
      (
        await http
          .post('/api/me/workouts')
          .set(auth)
          .send({
            kind: 'free',
            clientId: randomUUID(),
            performedOn: localDate,
            exercises: [{ exerciseId: ex['back-squat'], sets: work(load, 5) }],
          })
          .expect(201)
      ).body as Logged;
    const isPr = async (id: string) =>
      (await feed(auth)).find((w) => w.id === id)?.exercises[0].isPr;

    const first = await free(100);
    const second = await free(110);
    const third = await free(105);
    // A free workout has no results: the record is kept on its own.
    expect(second.records).toEqual([
      { exerciseId: ex['back-squat'], oneRepMax: expect.any(Number) },
    ]);
    expect(second.records[0].oneRepMax).toBeGreaterThan(110);
    expect([await isPr(first.workoutId), await isPr(second.workoutId)]).toEqual([false, true]);
    expect(await isPr(third.workoutId)).toBe(false);

    // The 110 corrected down to 95: no record there, and the 105 after it beats the 100 now.
    const [set] = (await feed(auth)).find((w) => w.id === second.workoutId)!.exercises[0].sets;
    await http
      .patch(`/api/me/workouts/${second.workoutId}`)
      .set(auth)
      .send({ sets: [{ setLogId: set.id, load: 95, reps: 5 }] })
      .expect(200);
    expect([await isPr(second.workoutId), await isPr(third.workoutId)]).toEqual([false, true]);

    // The 100 deleted: the 95 is the first ever, so nothing to beat; the 105 still beats the 95.
    await http.delete(`/api/me/workouts/${first.workoutId}`).set(auth).expect(204);
    expect([await isPr(second.workoutId), await isPr(third.workoutId)]).toEqual([false, true]);
  });

  it('the month summary and the calendar agree with the feed', async () => {
    const { auth } = await start('v2-summary');
    await http
      .post('/api/me/body-metrics')
      .set(auth)
      .send({ measuredOn: localDate, weightKg: 81.5 })
      .expect(204);
    await log(auth, [...warmup([20, 10]), ...work(50, 12, 11, 10)], work(40, 12, 12, 12, 12));
    await log(auth, work(50, 12, 12, 12), work(40, 12, 12, 12, 12));

    const items = (await feed(auth)).filter((w) => w.kind !== 'skip');
    const summary = (await http.get('/api/me/summary?period=month').set(auth).expect(200)).body;
    expect(summary).toMatchObject({ period: 'month', workouts: items.length });
    expect(summary.workouts).toBe(2);
    expect(summary.tonnage).toBe(items.reduce((sum, w) => sum + w.tonnage, 0));
    expect(summary.tonnage).toBe(50 * 33 + 40 * 48 + 50 * 36 + 40 * 48);
    expect(summary.bodyweight.value).toBe(81.5);

    // Exactly 30 days to the client's today (task 058); a date far off — UTC today.
    const shift = (days: number) =>
      new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
    const ahead = (
      await http
        .get(`/api/me/summary?period=month&date=${shift(1)}`)
        .set(auth)
        .expect(200)
    ).body;
    expect(ahead).toMatchObject({ from: shift(-28), to: shift(1), workouts: 2 });
    const far = (
      await http.get('/api/me/summary?period=month&date=2020-01-01').set(auth).expect(200)
    ).body;
    expect(far).toMatchObject({ from: shift(-29), to: shift(0) });

    await http.get('/api/me/summary?period=week').set(auth).expect(400);
    const calendar = (
      await http.get(`/api/me/calendar?from=${localDate}&to=${localDate}`).set(auth).expect(200)
    ).body;
    expect(calendar).toEqual({ dates: [localDate] });
  });
});
