/**
 * End-to-end: the wave review after a block of streetlifting (task 010) — facts and the
 * recommendation, the athlete's decision and its exact effect on the next block, the auto
 * "keep" when no decision comes, "back to the last weight". The users this test creates are
 * removed in afterAll. Needs a migrated + seeded database (DATABASE_URL); skipped otherwise.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { exerciseIds } from './exercise-ids.test-helpers.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { cycleReviews, users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
const localDate = new Date().toISOString().slice(0, 10);

interface Planned {
  sessionExerciseId: string;
  exercise: { id: string; slug: string };
  sets: number;
  repsMin: number;
  prescribedLoad: number | null;
  previousLoad: number | null;
}
interface Today {
  sessionKey: string;
  sessionId: string;
  userProgram: { id: string; position: { block: number; week: number } };
  exercises: Planned[];
  hasPendingReview: boolean;
}
interface ReviewExercise {
  exerciseId: string;
  wave: boolean;
  recommended: number;
  reason: string;
  options: number[];
  oneRepMax: number | null;
  facts: { setsPlanned: number; setsDone: number; readiness: { orange: number } };
  previews: {
    increment: number;
    week: number | null;
    topWeekLoadBefore: number | null;
    topWeekLoadAfter: number | null;
  }[];
}

describe.skipIf(!hasDb)('wave review', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  let ex: Record<string, string>;
  let streetId: string;
  const created: string[] = [];
  type Auth = { authorization: string };

  const register = async (name: string) => {
    const reg = await http
      .post('/api/auth/register')
      .send({ email: `e2e-${name}-${run}@example.com`, password: 'password123', displayName: name })
      .expect(201);
    created.push(reg.body.user.id);
    return { authorization: `Bearer ${reg.body.accessToken}` };
  };

  const startUser = async (name: string, variant = 'strength') => {
    const auth = await register(name);
    await http
      .post('/api/me/programs')
      .set(auth)
      .send({
        programId: streetId,
        variant,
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

  /** Logs today's session to plan; `tweak` may change readiness and reps per slug. */
  const logToday = async (
    auth: Auth,
    tweak: (day: Today) => { readiness?: string; reps?: Record<string, number[]> } = () => ({}),
  ) => {
    const day = await today(auth);
    const { readiness = 'green', reps = {} } = tweak(day);
    await http
      .post('/api/me/workouts')
      .set(auth)
      .send({
        clientId: randomUUID(),
        performedOn: localDate,
        userProgramId: day.userProgram.id,
        sessionId: day.sessionId,
        readiness,
        exercises: day.exercises.map((e) => ({
          sessionExerciseId: e.sessionExerciseId,
          exerciseId: e.exercise.id,
          sets: Array.from({ length: e.sets }, (_, i) => ({
            load: e.prescribedLoad ?? 20,
            reps: reps[e.exercise.slug]?.[i] ?? e.repsMin,
          })),
        })),
      })
      .expect(201);
    return day;
  };

  /** A whole block (4 weeks × 5 sessions); returns what each day planned. */
  const logBlock = async (auth: Auth, tweak?: Parameters<typeof logToday>[1]) => {
    const days: Today[] = [];
    for (let i = 0; i < 20; i++) days.push(await logToday(auth, tweak));
    return days;
  };

  /** Null when nothing waits: Nest sends an empty body for null (as GET /me/today does). */
  const review = async (auth: Auth) => {
    const res = await http.get('/api/me/cycle-review').set(auth).expect(200);
    return res.text ? (res.body as { block: number; exercises: ReviewExercise[] }) : null;
  };
  const of = (r: { exercises: ReviewExercise[] } | null, slug: string) =>
    r!.exercises.find((e) => e.exerciseId === ex[slug])!;
  const decide = (auth: Auth, r: { exercises: ReviewExercise[] }, chosen: Record<string, number>) =>
    http
      .post('/api/me/cycle-review')
      .set(auth)
      .send({
        decisions: r.exercises.map((e) => ({
          exerciseId: e.exerciseId,
          increment: Object.entries(chosen).find(([slug]) => ex[slug] === e.exerciseId)?.[1] ?? 0,
        })),
      });
  const oneRepMaxOf = async (auth: Auth, slug: string) =>
    (
      (await http.get('/api/me/one-rep-maxes').set(auth).expect(200)).body as {
        exerciseId: string;
        value: number;
      }[]
    ).find((r) => r.exerciseId === ex[slug])!.value;
  /** The A session (pull-ups) of `week` in the planned days. */
  const aAt = (days: Today[], week: number) =>
    days.find((d) => d.sessionKey === 'A' && d.userProgram.position.week === week)!;
  const pullUp = (d: Today) => d.exercises.find((e) => e.exercise.slug === 'weighted-pull-up')!;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
    const probe = await register('probe');
    ex = await exerciseIds(app);
    const programs = await http.get('/api/programs').set(probe).expect(200);
    streetId = programs.body.find((p: { slug: string }) => p.slug === 'streetlifting').id;
  });

  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    await app?.close();
  });

  it('a block to plan, all green: +5 for pull-ups and dips, a review for every main lift', async () => {
    const auth = await startUser('good');
    expect((await today(auth)).hasPendingReview).toBe(false);
    const days = await logBlock(auth);
    // In the first block there is no earlier weight to offer.
    expect(pullUp(days[0]).previousLoad).toBeNull();

    const r = await review(auth);
    expect(r!.block).toBe(0);
    for (const slug of ['weighted-pull-up', 'weighted-dip']) {
      expect(of(r, slug)).toMatchObject({
        wave: true,
        recommended: 5,
        reason: 'allDone',
        options: [0, 2.5, 5],
      });
      expect(of(r, slug).facts).toMatchObject({ setsPlanned: 9, setsDone: 9 });
    }
    // The other main lifts (legs, arm) are in the review too; paused accessories are not.
    expect(r!.exercises.filter((e) => !e.wave).length).toBeGreaterThan(0);
    expect(r!.exercises).toHaveLength(new Set(r!.exercises.map((e) => e.exerciseId)).size);
    // The +5 preview: the heaviest week exactly 5 kg heavier.
    const plus5 = of(r, 'weighted-pull-up').previews.find((p) => p.increment === 5)!;
    expect(plus5.topWeekLoadAfter! - plus5.topWeekLoadBefore!).toBe(5);
    expect(plus5.week).toBe(2); // the 2–3 week
    expect((await today(auth)).hasPendingReview).toBe(true);
  });

  it('«4 sets instead of 3» remembered in week 2: week 1 still counts with its plan of 3 (046)', async () => {
    const auth = await startUser('more-sets');
    const days: Today[] = [];
    for (let i = 0; i < 20; i++) {
      const day = await today(auth);
      days.push(day);
      const extra = day.sessionKey === 'A' && day.userProgram.position.week === 1;
      const res = await http
        .post('/api/me/workouts')
        .set(auth)
        .send({
          clientId: randomUUID(),
          performedOn: localDate,
          userProgramId: day.userProgram.id,
          sessionId: day.sessionId,
          readiness: 'green',
          exercises: day.exercises.map((e) => {
            const sets = e.sets + (extra && e.exercise.slug === 'weighted-pull-up' ? 1 : 0);
            return {
              sessionExerciseId: e.sessionExerciseId,
              exerciseId: e.exercise.id,
              sets: Array.from({ length: sets }, () => ({
                load: e.prescribedLoad ?? 20,
                reps: e.repsMin,
              })),
            };
          }),
        })
        .expect(201);
      if (extra) {
        const changes = (
          await http.get(`/api/me/workouts/${res.body.workoutId}/changes`).set(auth).expect(200)
        ).body as { kind: string }[];
        await http
          .post('/api/me/program/overrides')
          .set(auth)
          .send({ workoutId: res.body.workoutId, changes: changes.map((_, i) => i) })
          .expect(200);
      }
    }
    // The version took the 4th set: weeks 3 and 4 planned 4.
    expect(pullUp(aAt(days, 2)).sets).toBe(4);
    const r = await review(auth);
    expect(of(r, 'weighted-pull-up')).toMatchObject({ recommended: 5, reason: 'allDone' });
    // The deload week is not in the facts: 3 + 3 (as planned then) + 4 — all done. By the version
    // now it would have been 4 + 4 + 4 with one «missing» set, and a keep.
    expect(of(r, 'weighted-pull-up').facts).toMatchObject({ setsPlanned: 10, setsDone: 10 });
  });

  it('two orange days → +2,5 (tired days); 3 reps short → keep (miss)', async () => {
    const auth = await startUser('mixed');
    let orange = 0;
    await logBlock(auth, (day) => {
      if (day.sessionKey === 'A' && orange < 2) {
        orange++;
        return { readiness: 'orange' };
      }
      // Dips in the first B: 3 × 6–8 done as 6, 5, 4 → 3 reps short.
      if (day.sessionKey === 'B' && day.userProgram.position.week === 0) {
        return { reps: { 'weighted-dip': [6, 5, 4] } };
      }
      return {};
    });
    const r = await review(auth);
    expect(of(r, 'weighted-pull-up')).toMatchObject({ recommended: 2.5, reason: 'tiredDays' });
    expect(of(r, 'weighted-pull-up').facts.readiness.orange).toBe(2);
    expect(of(r, 'weighted-dip')).toMatchObject({ recommended: 0, reason: 'miss' });
  });

  it('the volume variant has no review', async () => {
    const auth = await startUser('volume', 'volume');
    await logBlock(auth);
    expect(await review(auth)).toBeNull();
    expect((await today(auth)).hasPendingReview).toBe(false);
  });

  it('+5: the heaviest week of the next block is exactly 5 kg heavier; once, a review point', async () => {
    const auth = await startUser('decide');
    const before = await logBlock(auth);
    const r = await review(auth);
    const res = await decide(auth, r!, { 'weighted-pull-up': 5, 'weighted-dip': 5 }).expect(200);
    const pull = res.body.exercises.find(
      (e: { exerciseId: string }) => e.exerciseId === ex['weighted-pull-up'],
    );
    expect(pull.chosen).toBe(5);
    expect(pull.oneRepMaxAfter).toBeGreaterThan(pull.oneRepMaxBefore);
    expect(await oneRepMaxOf(auth, 'weighted-pull-up')).toBe(pull.oneRepMaxAfter);

    const points = (
      await http
        .get('/api/me/progress/one-rep-max')
        .query({ exerciseId: ex['weighted-pull-up'] })
        .set(auth)
        .expect(200)
    ).body;
    expect(points.map((p: { source: string }) => p.source)).toEqual(['initial', 'review']);
    expect(points[1].review).toEqual({ chosen: 5, recommended: 5 });

    // A repeat is refused and adds nothing.
    const again = await decide(auth, r!, { 'weighted-pull-up': 5 }).expect(409);
    expect(again.body.message).toBe('review_already_decided');
    const pointsAfter = (
      await http
        .get('/api/me/progress/one-rep-max')
        .query({ exerciseId: ex['weighted-pull-up'] })
        .set(auth)
        .expect(200)
    ).body;
    expect(pointsAfter).toHaveLength(2);
    expect(await review(auth)).toBeNull();

    // Week 1 of block 2 offers week 1 of block 1 as the lighter weight.
    const week1 = await today(auth);
    expect(week1.userProgram.position).toMatchObject({ block: 1, week: 0 });
    expect(pullUp(week1).previousLoad).toBe(pullUp(aAt(before, 0)).prescribedLoad);

    // Week 3 (2–3 reps), the heaviest one: exactly +5 kg.
    const after: Today[] = [];
    for (let i = 0; i < 10; i++) after.push(await logToday(auth));
    const week3 = await today(auth);
    expect(week3.userProgram.position).toMatchObject({ block: 1, week: 2 });
    expect(pullUp(week3).prescribedLoad! - pullUp(aAt(before, 2)).prescribedLoad!).toBe(5);
  });

  it('refuses decisions that are not for this review', async () => {
    const auth = await startUser('refuse');
    await logBlock(auth);
    const r = (await review(auth))!;
    const all = r.exercises.map((e) => ({ exerciseId: e.exerciseId, increment: 0 }));
    const post = (decisions: unknown) =>
      http.post('/api/me/cycle-review').set(auth).send({ decisions });

    expect((await post(all.slice(1)).expect(400)).body.message).toBe('decisions_incomplete');
    expect(
      (await post([...all, { exerciseId: ex['bench-press'], increment: 0 }]).expect(400)).body
        .message,
    ).toBe('unknown_review_exercise');
    const odd = all.map((d, i) => (i === 0 ? { ...d, increment: 3.75 } : d));
    expect((await post(odd).expect(400)).body.message).toBe('increment_not_allowed');
    await post(all).expect(200);
  });

  it('no decision: the next block starts with the old weights, the review closes as keep (auto)', async () => {
    const auth = await startUser('auto');
    const before = await logBlock(auth);
    const r = await review(auth);
    expect(r).not.toBeNull();
    const pullBefore = await oneRepMaxOf(auth, 'weighted-pull-up');

    const first = await logToday(auth); // block 2, week 1 — without deciding
    expect(pullUp(first).prescribedLoad).toBe(pullUp(aAt(before, 0)).prescribedLoad);
    expect(await review(auth)).toBeNull();
    expect(await oneRepMaxOf(auth, 'weighted-pull-up')).toBe(pullBefore);

    const rows = await db
      .select()
      .from(cycleReviews)
      .where(eq(cycleReviews.userProgramId, first.userProgram.id));
    expect(rows.length).toBe(r!.exercises.length);
    for (const row of rows) expect(row).toMatchObject({ decidedBy: 'auto', chosen: 0 });
  });

  it('"back to the last weight" only after an increment, then a keep recommendation', async () => {
    const auth = await startUser('back');
    await logBlock(auth);
    const initial = await oneRepMaxOf(auth, 'weighted-pull-up');
    await decide(auth, (await review(auth))!, { 'weighted-pull-up': 5 }).expect(200);
    expect(await oneRepMaxOf(auth, 'weighted-pull-up')).toBeGreaterThan(initial);

    // Block 2: pull-ups miss in the first A (6, 4, 3 at 6–8 → 5 short) → keep.
    await logBlock(auth, (day) =>
      day.sessionKey === 'A' && day.userProgram.position.week === 0
        ? { reps: { 'weighted-pull-up': [6, 4, 3] } }
        : {},
    );
    const r = await review(auth);
    expect(of(r, 'weighted-pull-up')).toMatchObject({
      recommended: 0,
      reason: 'miss',
      options: [-5, 0, 2.5, 5],
    });
    // Dips kept the weight last time (0): no way back for them.
    expect(of(r, 'weighted-dip').options).toEqual([0, 2.5, 5]);

    await decide(auth, r!, { 'weighted-pull-up': -5 }).expect(200);
    expect(await oneRepMaxOf(auth, 'weighted-pull-up')).toBe(initial);
  });
});
