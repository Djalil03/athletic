/**
 * End-to-end: the week of a block in any order, skips and "Следующая неделя" (task 015, SPEC
 * notebook N1–N4) on the seeded streetlifting programme (A, B, legs, arm 1, arm 2). The users this
 * test creates are removed in afterAll. Needs a migrated + seeded database (DATABASE_URL); skipped
 * otherwise.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { Clock } from './modules/training/application/clock.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { sessionSkips, users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
const localDate = new Date().toISOString().slice(0, 10);
const addDays = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

interface Planned {
  sessionExerciseId: string;
  exercise: { id: string; slug: string };
  sets: number;
  repsMin: number;
  prescribedLoad: number | null;
}
interface Today {
  sessionKey: string;
  sessionId: string;
  userProgram: { id: string; status: string; position: { block: number; week: number } };
  week: {
    block: number;
    week: number;
    items: { sessionId: string; name: string; status: 'done' | 'skipped' | 'todo' }[];
    next: string | null;
    stalled: boolean;
  };
  exercises: Planned[];
  hasPendingReview: boolean;
}
type Auth = { authorization: string };

describe.skipIf(!hasDb)('flexible week', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  let clock: Clock;
  let ex: Record<string, string>;
  let streetId: string;
  /** Session key → id in the streetlifting template. */
  let key: Record<string, string>;
  const created: string[] = [];

  const register = async (name: string) => {
    const reg = await http
      .post('/api/auth/register')
      .send({ email: `e2e-${name}-${run}@example.com`, password: 'password123', displayName: name })
      .expect(201);
    created.push(reg.body.user.id);
    return { authorization: `Bearer ${reg.body.accessToken}` };
  };

  const startUser = async (name: string) => {
    const auth = await register(name);
    await http
      .post('/api/me/programs')
      .set(auth)
      .send({
        programId: streetId,
        variant: 'strength',
        startedOn: localDate,
        bodyweightKg: 80,
        oneRepMaxes: [
          { exerciseId: ex['weighted-pull-up'], set: { load: 40, reps: 3 } },
          { exerciseId: ex['weighted-dip'], set: { load: 60, reps: 3 } },
        ],
      })
      .expect(201);
    return auth;
  };

  const today = async (auth: Auth) =>
    (await http.get('/api/me/today').set(auth).expect(200)).body as Today;
  const sessionPlan = (auth: Auth, sessionKey: string) =>
    http.get(`/api/me/today/sessions/${key[sessionKey]}`).set(auth);
  const keyOf = (id: string | null) => Object.entries(key).find(([, v]) => v === id)?.[0] ?? null;

  /** A session's plan done to plan, as the body of POST /me/workouts. */
  const bodyOf = (day: Today) => ({
    clientId: randomUUID(),
    performedOn: localDate,
    userProgramId: day.userProgram.id,
    sessionId: day.sessionId,
    readiness: 'green',
    exercises: day.exercises.map((e) => ({
      sessionExerciseId: e.sessionExerciseId,
      exerciseId: e.exercise.id,
      sets: Array.from({ length: e.sets }, () => ({
        load: e.prescribedLoad ?? 20,
        reps: e.repsMin,
      })),
    })),
  });
  /** Logs a session of the current week to plan. */
  const log = async (auth: Auth, sessionKey: string) => {
    const day = (await sessionPlan(auth, sessionKey).expect(200)).body as Today;
    await http.post('/api/me/workouts').set(auth).send(bodyOf(day)).expect(201);
    return day;
  };
  const advance = (auth: Auth, block: number, week: number) =>
    http.post('/api/me/week/advance').set(auth).send({ block, week });

  const review = async (auth: Auth) => {
    const res = await http.get('/api/me/cycle-review').set(auth).expect(200);
    return res.text
      ? (res.body as { exercises: { exerciseId: string; recommended: number; reason: string }[] })
      : null;
  };
  const advice = (r: Awaited<ReturnType<typeof review>>, slug: string) =>
    r!.exercises.find((e) => e.exerciseId === ex[slug]);

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
    clock = app.get(Clock);
    const probe = await register('probe');
    const list = await http.get('/api/exercises').set(probe).expect(200);
    ex = Object.fromEntries(list.body.map((e: { slug: string; id: string }) => [e.slug, e.id]));
    const programs = await http.get('/api/programs').set(probe).expect(200);
    streetId = programs.body.find((p: { slug: string }) => p.slug === 'streetlifting').id;
    const detail = await http.get(`/api/programs/${streetId}`).set(probe).expect(200);
    key = Object.fromEntries(
      detail.body.sessions.map((s: { key: string; id: string }) => [s.key, s.id]),
    );
  });

  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    await app?.close();
  });

  it('B, then A, then legs: all recorded; the hint is always the first session to do', async () => {
    const auth = await startUser('order');
    const start = await today(auth);
    expect(keyOf(start.week.next)).toBe('A');
    expect(start.sessionKey).toBe('A');
    expect(start.week.items.map((i) => i.status)).toEqual(['todo', 'todo', 'todo', 'todo', 'todo']);

    await log(auth, 'B');
    expect(keyOf((await today(auth)).week.next)).toBe('A');
    await log(auth, 'A');
    expect(keyOf((await today(auth)).week.next)).toBe('legs');
    await log(auth, 'legs');
    const after = await today(auth);
    expect(keyOf(after.week.next)).toBe('arm1');
    expect(after.sessionKey).toBe('arm1');
    expect(after.week.items.map((i) => [keyOf(i.sessionId), i.status])).toEqual([
      ['A', 'done'],
      ['B', 'done'],
      ['legs', 'done'],
      ['arm1', 'todo'],
      ['arm2', 'todo'],
    ]);
    expect(after.userProgram.position).toMatchObject({ block: 0, week: 0 });
  });

  it('A again in the same week → 400 session_not_available; its plan is not offered', async () => {
    const auth = await startUser('twice');
    const a = await log(auth, 'A');
    // The same session once more (another tab, a stale screen), under a new key.
    const again = await http.post('/api/me/workouts').set(auth).send(bodyOf(a)).expect(400);
    expect(again.body.message).toBe('session_not_available');
    const plan = await sessionPlan(auth, 'A').expect(404);
    expect(plan.body.message).toBe('session_not_available');
  });

  it('the last session of the week closes it by itself', async () => {
    const auth = await startUser('close');
    for (const k of ['arm2', 'arm1', 'legs', 'B', 'A']) await log(auth, k);
    const next = await today(auth);
    expect(next.userProgram.position).toMatchObject({ block: 0, week: 1 });
    expect(next.week.items.every((i) => i.status === 'todo')).toBe(true);
  });

  it('"next week" with two left: two skips and the next week; a repeat changes nothing', async () => {
    const auth = await startUser('advance');
    for (const k of ['A', 'B', 'legs']) await log(auth, k);
    const res = await advance(auth, 0, 0).expect(200);
    expect(res.body.skipped.map(keyOf)).toEqual(['arm1', 'arm2']);
    expect(res.body.userProgram.position).toMatchObject({ block: 0, week: 1 });
    const upId = res.body.userProgram.id as string;
    const skips = () =>
      db
        .select()
        .from(sessionSkips)
        .where(inArray(sessionSkips.userProgramId, [upId]));
    expect(await skips()).toHaveLength(2);
    // The feed shows them as lines of their own, newest first, above the workouts of the week.
    const feed = (await http.get('/api/me/workouts').set(auth).expect(200)).body.items as {
      kind: string;
      sessionName: string | null;
      editable: boolean;
      exercises: unknown[];
    }[];
    // Skipped together: the same moment, their order between them is not meaningful.
    expect(
      feed
        .filter((i) => i.kind === 'skip')
        .map((i) => i.sessionName)
        .sort(),
    ).toEqual(['Арм 1', 'Арм 2']);
    expect(
      feed.filter((i) => i.kind === 'skip').every((i) => !i.editable && i.exercises.length === 0),
    ).toBe(true);
    expect(feed.filter((i) => i.kind === 'program')).toHaveLength(3);
    // Paged one by one, nothing is lost or repeated.
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page: { items: { id: string }[]; nextCursor: string | null } = (
        await http
          .get('/api/me/workouts')
          .query({ limit: 1, ...(cursor ? { cursor } : {}) })
          .set(auth)
          .expect(200)
      ).body;
      seen.push(...page.items.map((i) => i.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen).toHaveLength(5);
    expect(new Set(seen).size).toBe(5);

    // The same request again (a double tap): 200, the same answer, the second week untouched.
    const repeat = await advance(auth, 0, 0).expect(200);
    expect(repeat.body.skipped.map(keyOf)).toEqual(['arm1', 'arm2']);
    expect(repeat.body.userProgram.position).toMatchObject({ block: 0, week: 1 });
    expect(await skips()).toHaveLength(2);
    expect((await today(auth)).week.items.every((i) => i.status === 'todo')).toBe(true);

    // Once more weeks have passed, that old week is a conflict.
    await advance(auth, 0, 1).expect(200);
    expect((await advance(auth, 0, 0).expect(409)).body.message).toBe('week_mismatch');
    // A week that is not here yet as well.
    expect((await advance(auth, 1, 3).expect(409)).body.message).toBe('week_mismatch');
  });

  it('"next week" on the last week of a block starts the next one with its wave review', async () => {
    const auth = await startUser('block');
    for (let week = 0; week < 4; week++) await advance(auth, 0, week).expect(200);
    const next = await today(auth);
    expect(next.userProgram.position).toMatchObject({ block: 1, week: 0 });
    expect(next.hasPendingReview).toBe(true);
  });

  it('skipped arm days do not touch the advice for pull-ups and dips; a skipped A does', async () => {
    // Every week: A, B and legs to plan, the arm days skipped.
    const noArm = await startUser('no-arm');
    for (let week = 0; week < 4; week++) {
      for (const k of ['A', 'B', 'legs']) await log(noArm, k);
      await advance(noArm, 0, week).expect(200);
    }
    const r1 = await review(noArm);
    expect(advice(r1, 'weighted-pull-up')).toMatchObject({ recommended: 5, reason: 'allDone' });
    expect(advice(r1, 'weighted-dip')).toMatchObject({ recommended: 5, reason: 'allDone' });

    // A skipped in the first week: pull-ups not above +2,5 (incomplete); dips still +5.
    const noA = await startUser('no-a');
    for (let week = 0; week < 4; week++) {
      const days = week === 0 ? ['B', 'legs', 'arm1', 'arm2'] : ['A', 'B', 'legs', 'arm1', 'arm2'];
      for (const k of days) await log(noA, k);
      if (week === 0) await advance(noA, 0, 0).expect(200);
    }
    const r2 = await review(noA);
    expect(advice(r2, 'weighted-pull-up')).toMatchObject({
      recommended: 2.5,
      reason: 'incomplete',
    });
    expect(advice(r2, 'weighted-dip')).toMatchObject({ recommended: 5, reason: 'allDone' });
  });

  it('stalled 10 days after the first workout of the week, not after 9', async () => {
    const auth = await startUser('stalled');
    expect((await today(auth)).week.stalled).toBe(false);
    await log(auth, 'A');
    const real = clock.utcToday.bind(clock);
    try {
      clock.utcToday = () => addDays(localDate, 9);
      expect((await today(auth)).week.stalled).toBe(false);
      clock.utcToday = () => addDays(localDate, 10);
      expect((await today(auth)).week.stalled).toBe(true);
    } finally {
      clock.utcToday = real;
    }
  });
});
