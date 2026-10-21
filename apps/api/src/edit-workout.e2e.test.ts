/**
 * End-to-end: correcting and deleting a saved workout (task 018, SPEC notebook E1–E4) on the
 * seeded streetlifting programme. The users this test creates are removed in afterAll. Needs a
 * migrated + seeded database (DATABASE_URL); skipped otherwise.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { asc, eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { setLogs, users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
const localDate = new Date().toISOString().slice(0, 10);

interface Planned {
  sessionExerciseId: string;
  exercise: { id: string; slug: string };
  sets: number;
  repsMin: number;
  prescribedLoad: number | null;
}
interface Today {
  sessionId: string;
  userProgram: { id: string; position: { block: number; week: number } };
  week: { items: { sessionId: string; status: string }[] };
  exercises: Planned[];
}
type Auth = { authorization: string };

describe.skipIf(!hasDb)('correcting a saved workout', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  let ex: Record<string, string>;
  let streetId: string;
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
  const plan = async (auth: Auth, sessionKey: string) =>
    (await http.get(`/api/me/today/sessions/${key[sessionKey]}`).set(auth).expect(200))
      .body as Today;
  /** Logs a session to plan; `reps` overrides the reps of an exercise by slug. */
  const log = async (auth: Auth, sessionKey: string, reps: Record<string, number> = {}) => {
    const day = await plan(auth, sessionKey);
    const res = await http
      .post('/api/me/workouts')
      .set(auth)
      .send({
        clientId: randomUUID(),
        performedOn: localDate,
        userProgramId: day.userProgram.id,
        sessionId: day.sessionId,
        readiness: 'green',
        exercises: day.exercises.map((e) => ({
          sessionExerciseId: e.sessionExerciseId,
          exerciseId: e.exercise.id,
          sets: Array.from({ length: e.sets }, () => ({
            load: e.prescribedLoad ?? 60,
            reps: reps[e.exercise.slug] ?? e.repsMin,
          })),
        })),
      })
      .expect(201);
    return { day, workoutId: res.body.workoutId as string, results: res.body.results };
  };
  const setsOf = (workoutId: string) =>
    db
      .select()
      .from(setLogs)
      .where(eq(setLogs.workoutId, workoutId))
      .orderBy(asc(setLogs.position), asc(setLogs.setIndex));
  const correct = (auth: Auth, workoutId: string, body: object) =>
    http.patch(`/api/me/workouts/${workoutId}`).set(auth).send(body);
  const advance = (auth: Auth, block: number, week: number) =>
    http.post('/api/me/week/advance').set(auth).send({ block, week }).expect(200);
  const feed = async (auth: Auth) =>
    (await http.get('/api/me/workouts').set(auth).expect(200)).body.items as {
      id: string;
      editable: boolean;
    }[];
  const oneRepMax = async (auth: Auth, slug: string) =>
    (
      (await http.get('/api/me/one-rep-maxes').set(auth).expect(200)).body as {
        exerciseId: string;
        value: number;
      }[]
    ).find((r) => r.exerciseId === ex[slug])?.value ?? null;
  const points = async (auth: Auth, slug: string) =>
    (
      await http
        .get('/api/me/progress/one-rep-max')
        .query({ exerciseId: ex[slug] })
        .set(auth)
        .expect(200)
    ).body as { value: number; source: string }[];

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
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

  it('reps 5 → 7 in the current block: miss becomes complete, and the review sees it', async () => {
    const auth = await startUser('reps');
    // Week 1, pull-ups 6–8: logged with 3 reps a set — a clear miss.
    const { workoutId, results } = await log(auth, 'A', { 'weighted-pull-up': 3 });
    expect(results[0]).toMatchObject({ outcome: 'miss' });
    const pullSets = (await setsOf(workoutId)).filter(
      (s) => s.exerciseId === ex['weighted-pull-up'],
    );
    const res = await correct(auth, workoutId, {
      sets: pullSets.map((s) => ({ setLogId: s.id, load: s.load, reps: 7 })),
      notes: 'Ошибся при вводе',
    }).expect(200);
    expect(res.body.results[0]).toMatchObject({ outcome: 'complete', missedReps: 0 });
    expect(
      (await setsOf(workoutId))
        .filter((s) => s.exerciseId === ex['weighted-pull-up'])
        .map((s) => s.reps),
    ).toEqual([7, 7, 7]);
    const first = (await feed(auth))[0];
    expect(first).toMatchObject({ id: workoutId, editable: true });

    // The block to its end: the review counts the corrected sets — all to plan, +5.
    await log(auth, 'B');
    await advance(auth, 0, 0);
    for (let week = 1; week < 4; week++) {
      await log(auth, 'A');
      await log(auth, 'B');
      await advance(auth, 0, week);
    }
    const review = (await http.get('/api/me/cycle-review').set(auth).expect(200)).body;
    const pullUps = review.exercises.find(
      (e: { exerciseId: string }) => e.exerciseId === ex['weighted-pull-up'],
    );
    expect(pullUps).toMatchObject({ recommended: 5, reason: 'allDone' });

    // Now the block has a review and the programme is in the next one: read-only.
    const locked = await correct(auth, workoutId, { sets: [] }).expect(409);
    expect(locked.body.message).toBe('workout_locked');
    await http.delete(`/api/me/workouts/${workoutId}`).set(auth).expect(409);
    expect((await feed(auth)).find((w) => w.id === workoutId)?.editable).toBe(false);
  });

  it('a set the workout does not have → 400', async () => {
    const auth = await startUser('unknown');
    const { workoutId } = await log(auth, 'A');
    const bad = await correct(auth, workoutId, {
      sets: [{ setLogId: randomUUID(), load: 10, reps: 5 }],
    }).expect(400);
    expect(bad.body.message).toMatch(/^unknown_set/);
    await correct(await startUser('stranger'), workoutId, { sets: [] }).expect(404);
  });

  it('the workout that set a 1RM sets it again from the corrected sets; one history point', async () => {
    const auth = await startUser('first');
    // Legs: no squat 1RM yet — the first session sets it.
    const { workoutId, results } = await log(auth, 'legs', { 'back-squat': 5 });
    const before = await oneRepMax(auth, 'back-squat');
    expect(results[0]).toMatchObject({ outcome: 'firstSession', oneRepMaxAfter: before });
    const squat = (await setsOf(workoutId)).filter((s) => s.exerciseId === ex['back-squat']);
    const res = await correct(auth, workoutId, {
      sets: squat.map((s) => ({ setLogId: s.id, load: 80, reps: 8 })),
    }).expect(200);
    const after = await oneRepMax(auth, 'back-squat');
    expect(after).toBeGreaterThan(before!);
    expect(res.body.results[0]).toMatchObject({ outcome: 'firstSession', oneRepMaxAfter: after });
    const history = await points(auth, 'back-squat');
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ value: after, source: 'workout' });

    // Deleted: the squat has no 1RM again, and no point.
    await http.delete(`/api/me/workouts/${workoutId}`).set(auth).expect(204);
    expect(await oneRepMax(auth, 'back-squat')).toBeNull();
    expect(await points(auth, 'back-squat')).toEqual([]);
  });

  it('deleting B of this week opens it again; after the week closed it becomes a skip', async () => {
    const auth = await startUser('delete');
    const b = await log(auth, 'B');
    await http.delete(`/api/me/workouts/${b.workoutId}`).set(auth).expect(204);
    const today = (await http.get('/api/me/today').set(auth).expect(200)).body as Today;
    expect(today.week.items.find((i) => i.sessionId === key.B)?.status).toBe('todo');
    await http.get(`/api/me/workouts/${b.workoutId}/changes`).set(auth).expect(404);

    // B again, then "next week": deleting it now leaves a skip in that week.
    const again = await log(auth, 'B');
    await advance(auth, 0, 0);
    await http.delete(`/api/me/workouts/${again.workoutId}`).set(auth).expect(204);
    // The old week is closed; advancing it again changes nothing but reports its skips.
    const repeat = await advance(auth, 0, 0);
    expect(repeat.body.skipped).toContain(key.B);
    expect(
      (await http.get('/api/me/today').set(auth).expect(200)).body.userProgram.position,
    ).toMatchObject({ block: 0, week: 1 });
  });

  it('a free workout of the current block can be corrected; the note too', async () => {
    const auth = await startUser('free');
    const res = await http
      .post('/api/me/workouts')
      .set(auth)
      .send({
        kind: 'free',
        clientId: randomUUID(),
        performedOn: localDate,
        exercises: [{ exerciseId: ex['back-squat'], sets: [{ load: 60, reps: 5 }] }],
      })
      .expect(201);
    const [set] = await setsOf(res.body.workoutId);
    await correct(auth, res.body.workoutId, {
      sets: [{ setLogId: set.id, load: 62.5, reps: 6 }],
      notes: 'Во дворе',
    }).expect(200);
    const [item] = (await http.get('/api/me/workouts').set(auth).expect(200)).body.items;
    expect(item).toMatchObject({ kind: 'free', notes: 'Во дворе', editable: true });
    expect(item.exercises[0].sets[0]).toMatchObject({ load: 62.5, reps: 6 });
    // A free workout never sets a 1RM, corrected or not.
    expect(await oneRepMax(auth, 'back-squat')).toBeNull();
  });
});
