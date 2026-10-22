/**
 * End-to-end: a workout logged as it was really done (task 016, SPEC notebook T1–T5, F1–F2):
 * a slot done with another exercise, an exercise added, a set over the plan, another order,
 * rest; and a free workout outside the programme. Bench press stands in for "dips on a machine"
 * and the gripper for the added push-ups — the seed has no such exercises. The users this test
 * creates are removed in afterAll. Needs a migrated + seeded database (DATABASE_URL); skipped
 * otherwise.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { asc, eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { setLogs, users, workouts } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
const localDate = new Date().toISOString().slice(0, 10);

interface Planned {
  sessionExerciseId: string;
  exercise: { id: string; slug: string };
  role: string;
  sets: number;
  repsMin: number;
  prescribedLoad: number | null;
  lastTime: {
    performedOn: string;
    sets: { load: number; reps: number; restSeconds: number | null }[];
  } | null;
}
interface Today {
  sessionKey: string;
  sessionId: string;
  userProgram: { id: string };
  exercises: Planned[];
}
type Auth = { authorization: string };
type Set = { load: number; reps: number; restSeconds?: number };

describe.skipIf(!hasDb)('notebook: the workout as it was done', () => {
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
  const startUser = async (name: string, oneRepMaxes = true) => {
    const auth = await register(name);
    await http
      .post('/api/me/programs')
      .set(auth)
      .send({
        programId: streetId,
        variant: 'strength',
        startedOn: localDate,
        bodyweightKg: 80,
        oneRepMaxes: oneRepMaxes
          ? [
              { exerciseId: ex['weighted-pull-up'], set: { load: 40, reps: 3 } },
              { exerciseId: ex['weighted-dip'], set: { load: 60, reps: 3 } },
            ]
          : [],
      })
      .expect(201);
    return auth;
  };
  const plan = async (auth: Auth, sessionKey: string) =>
    (await http.get(`/api/me/today/sessions/${key[sessionKey]}`).set(auth).expect(200))
      .body as Today;
  const slot = (day: Today, slug: string) => day.exercises.find((e) => e.exercise.slug === slug)!;
  const asPlanned = (p: Planned): Set[] =>
    Array.from({ length: p.sets }, () => ({ load: p.prescribedLoad ?? 20, reps: p.repsMin }));
  const post = (auth: Auth, body: object) => http.post('/api/me/workouts').set(auth).send(body);
  const programWorkout = (day: Today, exercises: object[]) => ({
    clientId: randomUUID(),
    performedOn: localDate,
    userProgramId: day.userProgram.id,
    sessionId: day.sessionId,
    readiness: 'green',
    exercises,
  });
  /** Every slot of the day done to plan, in plan order (the format before task 016). */
  const toPlan = (day: Today) =>
    programWorkout(
      day,
      day.exercises.map((e) => ({
        sessionExerciseId: e.sessionExerciseId,
        exerciseId: e.exercise.id,
        sets: asPlanned(e),
      })),
    );
  const oneRepMaxes = async (auth: Auth) =>
    (
      (await http.get('/api/me/one-rep-maxes').set(auth).expect(200)).body as {
        exerciseId: string;
        value: number;
      }[]
    ).map((r) => r.exerciseId);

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

  it('A with dips replaced, 4 sets of pull-ups, an added exercise and another order', async () => {
    const auth = await startUser('changed');
    const a = await plan(auth, 'A');
    const pull = slot(a, 'weighted-pull-up');
    const dips = slot(a, 'weighted-dip');
    const pullSets: Set[] = [...asPlanned(pull), { load: 10, reps: 3 }].map((s, i) => ({
      ...s,
      restSeconds: [undefined, 10, 120, 180][i],
    }));
    const res = await post(
      auth,
      programWorkout(a, [
        // Done first: the dip slot, with another exercise of the catalogue.
        {
          sessionExerciseId: dips.sessionExerciseId,
          exerciseId: ex['bench-press'],
          sets: [{ load: 60, reps: 8 }],
        },
        { sessionExerciseId: pull.sessionExerciseId, exerciseId: pull.exercise.id, sets: pullSets },
        // Added during the workout.
        {
          exerciseId: ex.gripper,
          sets: [
            { load: 0, reps: 15 },
            { load: 0, reps: 12 },
          ],
        },
      ]),
    ).expect(201);
    // Results for the slots only, in the place they were done.
    expect(
      res.body.results.map((r: { exerciseId: string; position: number }) => [
        r.exerciseId,
        r.position,
      ]),
    ).toEqual([
      [ex['bench-press'], 0],
      [ex['weighted-pull-up'], 1],
    ]);
    expect(res.body.results[1]).toMatchObject({ outcome: 'complete', missedReps: 0 });

    const rows = await db
      .select()
      .from(setLogs)
      .where(eq(setLogs.workoutId, res.body.workoutId))
      .orderBy(asc(setLogs.position), asc(setLogs.setIndex));
    expect(
      rows.map((s) => [s.exerciseId, s.position, s.sessionExerciseId, s.setIndex, s.restSeconds]),
    ).toEqual([
      [ex['bench-press'], 0, dips.sessionExerciseId, 0, null],
      [ex['weighted-pull-up'], 1, pull.sessionExerciseId, 0, null],
      // 10 s is a tap by mistake: not kept; 120 and 180 are.
      [ex['weighted-pull-up'], 1, pull.sessionExerciseId, 1, null],
      [ex['weighted-pull-up'], 1, pull.sessionExerciseId, 2, 120],
      [ex['weighted-pull-up'], 1, pull.sessionExerciseId, 3, 180],
      [ex.gripper, 2, null, 0, null],
      [ex.gripper, 2, null, 1, null],
    ]);
    // The added exercise never sets a 1RM.
    expect(await oneRepMaxes(auth)).not.toContain(ex.gripper);

    // The feed: the order done, the added exercise without a result, rest at its set.
    const feed = (await http.get('/api/me/workouts').set(auth).expect(200)).body.items[0];
    expect(feed.kind).toBe('program');
    expect(
      feed.exercises.map((e: { exerciseId: string; outcome: string | null }) => [
        e.exerciseId,
        e.outcome,
      ]),
    ).toEqual([
      [ex['bench-press'], 'firstSession'],
      [ex['weighted-pull-up'], 'complete'],
      [ex.gripper, null],
    ]);
    expect(
      feed.exercises[1].sets.map((s: { restSeconds: number | null }) => s.restSeconds),
    ).toEqual([null, null, 120, 180]);
  });

  it('a 4th set of pull-ups is not in the review: a block to plan with a bad extra set is +5', async () => {
    const auth = await startUser('extra');
    for (let week = 0; week < 4; week++) {
      const a = await plan(auth, 'A');
      const pull = slot(a, 'weighted-pull-up');
      await post(
        auth,
        programWorkout(
          a,
          a.exercises.map((e) => ({
            sessionExerciseId: e.sessionExerciseId,
            exerciseId: e.exercise.id,
            // Pull-ups: the plan, then a 4th set far short and lighter.
            sets: e === pull ? [...asPlanned(e), { load: 5, reps: 1 }] : asPlanned(e),
          })),
        ),
      ).expect(201);
      await post(auth, toPlan(await plan(auth, 'B'))).expect(201);
      await http.post('/api/me/week/advance').set(auth).send({ block: 0, week }).expect(200);
    }
    const review = (await http.get('/api/me/cycle-review').set(auth).expect(200)).body;
    const pullUps = review.exercises.find(
      (e: { exerciseId: string }) => e.exerciseId === ex['weighted-pull-up'],
    );
    expect(pullUps.facts).toMatchObject({
      setsPlanned: 9,
      setsDone: 9,
      maxMissedReps: 0,
      loweredSessions: 0,
    });
    expect(pullUps).toMatchObject({ recommended: 5, reason: 'allDone' });
  });

  it('a free workout with pull-ups and no 1RM: no 1RM, the week stays, A shows it as last time', async () => {
    const auth = await startUser('free', false);
    const before = await plan(auth, 'A');
    expect(slot(before, 'weighted-pull-up').lastTime).toBeNull();

    const body = {
      kind: 'free',
      clientId: randomUUID(),
      performedOn: localDate,
      notes: 'Турник во дворе',
      exercises: [
        {
          exerciseId: ex['weighted-pull-up'],
          sets: [
            { load: 10, reps: 6 },
            { load: 10, reps: 5, restSeconds: 150 },
          ],
        },
      ],
    };
    const res = await post(auth, body).expect(201);
    expect(res.body).toMatchObject({ results: [], userProgram: null });
    // The same request again: the same answer, still one workout.
    const again = await post(auth, body).expect(200);
    expect(again.body.workoutId).toBe(res.body.workoutId);
    const [stored] = await db.select().from(workouts).where(eq(workouts.id, res.body.workoutId));
    expect(stored).toMatchObject({
      kind: 'free',
      userProgramId: null,
      sessionId: null,
      block: null,
      week: null,
    });

    expect(await oneRepMaxes(auth)).not.toContain(ex['weighted-pull-up']);
    const today = (await http.get('/api/me/today').set(auth).expect(200)).body;
    expect(today.week.items.every((i: { status: string }) => i.status === 'todo')).toBe(true);
    expect(slot(await plan(auth, 'A'), 'weighted-pull-up').lastTime).toEqual({
      performedOn: localDate,
      sets: [
        { load: 10, reps: 6, restSeconds: null },
        { load: 10, reps: 5, restSeconds: 150 },
      ],
    });
    const last = await http
      .get(`/api/me/exercises/${ex['weighted-pull-up']}/last`)
      .set(auth)
      .expect(200);
    expect(last.body.sets).toHaveLength(2);
    const feed = (await http.get('/api/me/workouts').set(auth).expect(200)).body.items[0];
    expect(feed).toMatchObject({ kind: 'free', notes: 'Турник во дворе', sessionName: null });

    // A free workout without a programme is the only kind there is.
    const solo = await register('solo');
    await post(solo, { ...body, clientId: randomUUID() }).expect(400); // no body weight yet
    await post(solo, {
      kind: 'free',
      clientId: randomUUID(),
      performedOn: localDate,
      exercises: [{ exerciseId: ex['back-squat'], sets: [{ load: 60, reps: 5 }] }],
    }).expect(201);
  });

  it('the old client format (the slots in plan order) is recorded as before', async () => {
    const auth = await startUser('old');
    const res = await post(auth, toPlan(await plan(auth, 'A'))).expect(201);
    expect(res.body.results).toHaveLength(2);
  });

  it('an exercise is never done: no last time; an unknown exercise is refused', async () => {
    const auth = await startUser('unknown');
    const res = await http.get(`/api/me/exercises/${ex['leg-curl']}/last`).set(auth).expect(200);
    expect(res.text).toBe('');
    const a = await plan(auth, 'A');
    const bad = await post(
      auth,
      programWorkout(a, [{ exerciseId: randomUUID(), sets: [{ load: 1, reps: 1 }] }]),
    ).expect(400);
    expect(bad.body.message).toMatch(/^unknown_exercise/);
  });

  it('searches the catalogue by name in the user language, Russian as a fallback', async () => {
    const auth = await register('search');
    const ru = await http.get('/api/exercises').query({ query: 'подтяг' }).set(auth).expect(200);
    expect(ru.body.map((e: { slug: string }) => e.slug)).toContain('weighted-pull-up');
    const en = await http
      .get('/api/exercises')
      // 'pull' alone matches more than a page of the imported catalogue (task 024).
      .query({ query: 'weighted pull' })
      .set({ ...auth, 'accept-language': 'en' })
      .expect(200);
    expect(en.body.map((e: { slug: string }) => e.slug)).toContain('weighted-pull-up');
    const none = await http.get('/api/exercises').query({ query: 'zzz' }).set(auth).expect(200);
    expect(none.body).toEqual([]);
  });
});
