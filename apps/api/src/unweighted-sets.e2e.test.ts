/**
 * End-to-end (task 061): a set of a lift on a bar, dumbbells or a machine at 0 kg is a weight
 * nobody typed — an old client in the offline queue may still send it. The workout is kept, but
 * no 1RM and no slot weight moves; a workout with no working rep is refused (empty_workout).
 * The users and the test programmes are removed in afterAll. Needs a migrated + seeded database
 * (DATABASE_URL); skipped otherwise.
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
import { programs, users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
const localDate = new Date().toISOString().slice(0, 10);

interface Today {
  sessionId: string;
  userProgram: { id: string };
  exercises: {
    sessionExerciseId: string;
    exercise: { id: string };
    needsOneRepMax: boolean;
    prescribedLoad: number | null;
    pickWeight: unknown;
  }[];
}
type Auth = { authorization: string };

describe.skipIf(!hasDb)('a weight not typed (task 061)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  let ex: Record<string, string>;
  let admin: Auth;
  const created: string[] = [];
  const createdPrograms: string[] = [];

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

  const createProgram = async (
    method: Record<string, unknown>,
    rule: Record<string, unknown>,
    slug: string,
  ) => {
    const res = await http
      .post('/api/admin/programs')
      .set(admin)
      .send({
        slug: `e2e-unweighted-${String(method.type).toLowerCase()}-${run}`,
        tier: 'base',
        sport: 'test',
        variants: ['mass'],
        weeksPerBlock: 12,
        blocks: 12,
        progression: { mass: method },
        translations: [
          { locale: 'ru', name: `unweighted ${String(method.type)}`, description: null },
        ],
        sessions: [
          {
            key: 'A',
            translations: [{ locale: 'ru', name: 'A' }],
            exercises: [
              {
                exerciseId: ex[slug],
                role: 'main',
                alternativeIds: [],
                groupId: null,
                rules: { mass: rule },
                modifiers: null,
              },
            ],
          },
        ],
      })
      .expect(201);
    createdPrograms.push(res.body.id);
    return res.body.id as string;
  };

  const start = async (name: string, programId: string, oneRepMax?: number) => {
    const user = await register(name);
    await http
      .post('/api/me/programs')
      .set(user.auth)
      .send({ programId, variant: 'mass', startedOn: localDate, bodyweightKg: 80 })
      .expect(201);
    if (oneRepMax !== undefined)
      await http
        .put('/api/me/one-rep-maxes')
        .set(user.auth)
        .send({ exerciseId: ex['back-squat'], set: { load: oneRepMax, reps: 1 } })
        .expect(200);
    return user.auth;
  };
  const today = async (auth: Auth) =>
    (await http.get('/api/me/today').set(auth).expect(200)).body as Today;
  const log = async (auth: Auth, sets: { load: number; reps: number }[], expected = 201) => {
    const day = await today(auth);
    return http
      .post('/api/me/workouts')
      .set(auth)
      .send({
        clientId: randomUUID(),
        performedOn: localDate,
        userProgramId: day.userProgram.id,
        sessionId: day.sessionId,
        readiness: 'green',
        exercises: [
          {
            sessionExerciseId: day.exercises[0].sessionExerciseId,
            exerciseId: day.exercises[0].exercise.id,
            sets,
          },
        ],
      })
      .expect(expected);
  };
  const oneRepMaxOf = async (auth: Auth) =>
    (
      (await http.get('/api/me/one-rep-maxes').set(auth).expect(200)).body as {
        exerciseId: string;
        value: number;
      }[]
    ).find((m) => m.exerciseId === ex['back-squat'])?.value ?? null;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
    ex = await exerciseIds(app);
    const a = await register('unweighted-admin');
    await db.update(users).set({ role: 'admin' }).where(eq(users.id, a.id));
    const login = await http
      .post('/api/auth/login')
      .send({ email: `e2e-unweighted-admin-${run}@example.com`, password: 'password123' })
      .expect(200);
    admin = { authorization: `Bearer ${login.body.accessToken}` };
  });

  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    if (createdPrograms.length)
      await db.delete(programs).where(inArray(programs.id, createdPrograms));
    await app?.close();
  });

  const zeros = [
    { load: 0, reps: 10 },
    { load: 0, reps: 10 },
    { load: 0, reps: 10 },
  ];

  it('waveReview: 0 kg is saved, sets no 1RM and leaves the one there is', async () => {
    const program = await createProgram(
      { type: 'waveReview', increments: [2.5, 5] },
      { type: 'straight', sets: 3, reps: 5 },
      'back-squat',
    );
    // No 1RM yet: the squat at 0 kg does not set one; the next workout with a weight does.
    const fresh = await start('wave-fresh', program);
    const first = await log(fresh, zeros);
    expect(first.body.results[0]).toMatchObject({ oneRepMaxAfter: null });
    expect(await oneRepMaxOf(fresh)).toBeNull();
    expect((await today(fresh)).exercises[0].needsOneRepMax).toBe(true);
    await log(fresh, [{ load: 100, reps: 5 }]);
    expect(await oneRepMaxOf(fresh)).toBeGreaterThan(100);

    // A 1RM of 140: a forgotten weight leaves it, and the plan.
    const known = await start('wave-known', program, 140);
    const before = await oneRepMaxOf(known);
    const planned = (await today(known)).exercises[0].prescribedLoad;
    const res = await log(known, zeros);
    expect(res.body.results[0]).toMatchObject({
      outcome: 'firstSession',
      oneRepMaxBefore: before,
      oneRepMaxAfter: before,
    });
    expect(await oneRepMaxOf(known)).toBe(before);
    expect((await today(known)).exercises[0].prescribedLoad).toBe(planned);
  });

  it('double: 0 kg does not start the slot’s weight', async () => {
    const program = await createProgram(
      { type: 'double' },
      { type: 'double', sets: 3, repsMin: 8, repsMax: 12 },
      'back-squat',
    );
    const auth = await start('double-zero', program);
    const res = await log(auth, zeros);
    expect(res.body.results[0]).toMatchObject({ nextLoad: null, suggestion: null });
    expect((await today(auth)).exercises[0]).toMatchObject({
      prescribedLoad: null,
      pickWeight: { targetReps: 12 },
    });
    await log(auth, [
      { load: 60, reps: 12 },
      { load: 60, reps: 11 },
    ]);
    expect((await today(auth)).exercises[0].prescribedLoad).toBe(60);
    // Later a forgotten weight leaves the slot's weight where it is.
    await log(auth, zeros);
    expect((await today(auth)).exercises[0].prescribedLoad).toBe(60);
  });

  it('linear: 0 kg does not start the slot’s weight', async () => {
    const program = await createProgram(
      { type: 'linear' },
      { type: 'linear', sets: 5, reps: 5 },
      'back-squat',
    );
    const auth = await start('linear-zero', program);
    await log(auth, [
      { load: 0, reps: 5 },
      { load: 0, reps: 5 },
    ]);
    expect((await today(auth)).exercises[0].prescribedLoad).toBeNull();
    await log(auth, [{ load: 80, reps: 5 }]);
    expect((await today(auth)).exercises[0].prescribedLoad).toBe(80);
  });

  it('a workout with no working rep is refused: 400 empty_workout, nothing saved', async () => {
    const program = await createProgram(
      { type: 'none' },
      { type: 'straight', sets: 3, reps: 5 },
      'back-squat',
    );
    const auth = await start('empty', program);
    const bad = await log(auth, [{ load: 100, reps: 0 }], 400);
    expect(bad.body.message).toBe('empty_workout');
    const noSets = await log(auth, [], 400);
    expect(noSets.body.message).toBe('empty_workout');
    const warmup = await log(auth, [{ load: 40, reps: 5, kind: 'warmup' } as never], 400);
    expect(warmup.body.message).toBe('empty_workout');
    const list = await http.get('/api/me/workouts').set(auth).expect(200);
    expect(list.body.items).toHaveLength(0);
    // A free workout of zero reps too.
    const free = await http
      .post('/api/me/workouts')
      .set(auth)
      .send({
        clientId: randomUUID(),
        performedOn: localDate,
        kind: 'free',
        exercises: [{ exerciseId: ex['back-squat'], sets: [{ load: 60, reps: 0 }] }],
      })
      .expect(400);
    expect(free.body.message).toBe('empty_workout');
  });
});
