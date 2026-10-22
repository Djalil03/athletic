/**
 * End-to-end: working weights of double and linear programmes (task 032, SPEC programs 3) — the
 * first session sets the slot's weight, the next ones move it, a rollback waits for the athlete,
 * a replaced exercise picks its weight again, deleting or correcting the last workout puts the
 * weight back. The users and the test programmes are removed in afterAll. Needs a migrated +
 * seeded database (DATABASE_URL); skipped otherwise.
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

interface Planned {
  sessionExerciseId: string;
  exercise: { id: string; slug: string };
  sets: number;
  repsMin: number;
  repsMax: number;
  needsOneRepMax: boolean;
  prescribedLoad: number | null;
  weightRule: 'double' | 'linear' | null;
  pickWeight: { targetReps: number } | null;
  pendingRollback: number | null;
}
interface Today {
  sessionId: string;
  userProgram: { id: string };
  exercises: Planned[];
}
interface Result {
  exerciseId: string;
  nextLoad: number | null;
  suggestion: string | null;
}
type Auth = { authorization: string };
type Rule = Record<string, unknown>;

describe.skipIf(!hasDb)('working weights of double and linear programmes', () => {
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

  /** A one-session programme; every workout closes its week, 144 weeks to go. */
  const createProgram = async (method: 'double' | 'linear', rule: Rule, slug: string) => {
    const res = await http
      .post('/api/admin/programs')
      .set(admin)
      .send({
        slug: `e2e-${method}-${slug}-${run}`,
        tier: 'base',
        sport: 'test',
        variants: ['mass'],
        weeksPerBlock: 12,
        blocks: 12,
        progression: { mass: { type: method } },
        translations: [{ locale: 'ru', name: `${method} ${slug}`, description: null }],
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

  const start = async (name: string, programId: string) => {
    const user = await register(name);
    await http
      .post('/api/me/programs')
      .set(user.auth)
      .send({ programId, variant: 'mass', startedOn: localDate, bodyweightKg: 80 })
      .expect(201);
    return user.auth;
  };
  const today = async (auth: Auth) =>
    (await http.get('/api/me/today').set(auth).expect(200)).body as Today;
  /** Logs the session with the slot's exercise (or another one) at this weight and these reps. */
  const log = async (auth: Auth, load: number, reps: number[], exerciseId?: string) => {
    const day = await today(auth);
    const slot = day.exercises[0];
    const res = await http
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
            sessionExerciseId: slot.sessionExerciseId,
            exerciseId: exerciseId ?? slot.exercise.id,
            sets: reps.map((r) => ({ load, reps: r })),
          },
        ],
      })
      .expect(201);
    return res.body as { workoutId: string; results: Result[] };
  };
  const slotOf = async (auth: Auth) => (await today(auth)).exercises[0];
  const rollback = (auth: Auth, slotId: string, accept: boolean) =>
    http.post(`/api/me/slot-loads/${slotId}/rollback`).set(auth).send({ accept });

  const double = { type: 'double', sets: 3, repsMin: 8, repsMax: 12 };
  const linear = { type: 'linear', sets: 5, reps: 5 };
  let benchDouble: string;
  let squatLinear: string;
  let curlDouble: string;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
    ex = await exerciseIds(app);
    const a = await register('loads-admin');
    await db.update(users).set({ role: 'admin' }).where(eq(users.id, a.id));
    const login = await http
      .post('/api/auth/login')
      .send({ email: `e2e-loads-admin-${run}@example.com`, password: 'password123' })
      .expect(200);
    admin = { authorization: `Bearer ${login.body.accessToken}` };
    benchDouble = await createProgram('double', double, 'bench-press');
    squatLinear = await createProgram('linear', linear, 'back-squat');
    curlDouble = await createProgram('double', double, 'hammer-curl');
  });

  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    if (createdPrograms.length)
      await db.delete(programs).where(inArray(programs.id, createdPrograms));
    await app?.close();
  });

  it('a double variant takes double slots only', async () => {
    const res = await http
      .post('/api/admin/programs')
      .set(admin)
      .send({
        slug: `e2e-mismatch-${run}`,
        tier: 'base',
        sport: 'test',
        variants: ['mass'],
        weeksPerBlock: 4,
        blocks: 1,
        progression: { mass: { type: 'double' } },
        translations: [{ locale: 'ru', name: 'mismatch', description: null }],
        sessions: [
          {
            key: 'A',
            translations: [{ locale: 'ru', name: 'A' }],
            exercises: [
              {
                exerciseId: ex['bench-press'],
                role: 'main',
                alternativeIds: [],
                groupId: null,
                rules: { mass: { type: 'straight', sets: 3, reps: 8 } },
                modifiers: null,
              },
            ],
          },
        ],
      })
      .expect(400);
    expect(res.body.details).toContainEqual({
      path: 'sessions.0.exercises.0.rules.mass',
      code: 'rule_mismatch',
    });
  });

  it('double 3×8–12: the first workout sets 40, all at the top → 42,5, no 1RM asked', async () => {
    const auth = await start('double-up', benchDouble);
    expect(await slotOf(auth)).toMatchObject({
      weightRule: 'double',
      sets: 3,
      repsMin: 8,
      repsMax: 12,
      needsOneRepMax: false,
      prescribedLoad: null,
      pickWeight: { targetReps: 12 },
      pendingRollback: null,
    });
    const first = await log(auth, 40, [12, 11, 10]);
    expect(first.results[0]).toMatchObject({ nextLoad: 40, suggestion: 'start' });
    expect(await slotOf(auth)).toMatchObject({ prescribedLoad: 40, pickWeight: null });

    const second = await log(auth, 40, [12, 12, 12]);
    expect(second.results[0]).toMatchObject({ nextLoad: 42.5, suggestion: 'increase' });
    expect((await slotOf(auth)).prescribedLoad).toBe(42.5);
  });

  it('two misses below the range: "Снизить до 35?" — yes → 35, no → 40 and the count starts again', async () => {
    for (const [name, accept, load] of [
      ['double-yes', true, 35],
      ['double-no', false, 40],
    ] as const) {
      const auth = await start(name, benchDouble);
      await log(auth, 40, [9, 8, 7]);
      expect((await log(auth, 40, [9, 8, 7])).results[0].suggestion).toBe('hold');
      const missed = await log(auth, 40, [9, 8, 7]);
      expect(missed.results[0]).toMatchObject({ nextLoad: 40, suggestion: 'rollback' });
      const slot = await slotOf(auth);
      expect(slot).toMatchObject({ prescribedLoad: 40, pendingRollback: 35 });

      const decided = await rollback(auth, slot.sessionExerciseId, accept).expect(200);
      expect(decided.body).toMatchObject({ load, failuresInRow: 0, pendingRollback: null });
      expect(await slotOf(auth)).toMatchObject({ prescribedLoad: load, pendingRollback: null });
      const again = await rollback(auth, slot.sessionExerciseId, accept).expect(409);
      expect(again.body.message).toBe('no_pending_rollback');
    }
  });

  it('linear 5×5 squat: +5 after a full session, three misses in a row → −10 %', async () => {
    const auth = await start('linear', squatLinear);
    expect((await slotOf(auth)).pickWeight).toEqual({ targetReps: 5 });
    await log(auth, 100, [5, 5, 5, 5, 5]);
    expect((await log(auth, 100, [5, 5, 5, 5, 5])).results[0]).toMatchObject({
      nextLoad: 105,
      suggestion: 'increase',
    });
    const short = [5, 5, 5, 4, 3];
    expect((await log(auth, 105, short)).results[0].suggestion).toBe('hold');
    expect((await log(auth, 105, short)).results[0].suggestion).toBe('hold');
    expect((await log(auth, 105, short)).results[0]).toMatchObject({
      nextLoad: 105,
      suggestion: 'rollback',
    });
    expect(await slotOf(auth)).toMatchObject({ prescribedLoad: 105, pendingRollback: 90 });
  });

  it('the exercise replaced in their version: its weight is picked again, the old one is not used', async () => {
    const auth = await start('replace', benchDouble);
    await log(auth, 40, [12, 12, 12]);
    // A one-off swap keeps the slot's weight.
    const swapped = await log(auth, 20, [12, 12, 12], ex['hammer-curl']);
    expect(swapped.results[0]).toMatchObject({ nextLoad: null, suggestion: null });
    expect((await slotOf(auth)).prescribedLoad).toBe(40);

    const changes = (
      await http.get(`/api/me/workouts/${swapped.workoutId}/changes`).set(auth).expect(200)
    ).body as { index: number }[];
    await http
      .post('/api/me/program/overrides')
      .set(auth)
      .send({ workoutId: swapped.workoutId, changes: changes.map((c) => c.index) })
      .expect(200);
    expect(await slotOf(auth)).toMatchObject({
      exercise: { slug: 'hammer-curl' },
      prescribedLoad: null,
      pickWeight: { targetReps: 12 },
    });
    expect((await log(auth, 14, [12, 12, 12])).results[0].nextLoad).toBe(14);
  });

  it('deleting the last workout puts the weight back; correcting it judges it again', async () => {
    const auth = await start('delete', benchDouble);
    await log(auth, 40, [12, 11, 10]);
    const up = await log(auth, 40, [12, 12, 12]);
    expect((await slotOf(auth)).prescribedLoad).toBe(42.5);

    // 12/12/10 is not the top any more: the weight stays 40.
    const workout = (await http.get(`/api/me/workouts/${up.workoutId}`).set(auth).expect(200))
      .body as { exercises: { sets: { id: string }[] }[] };
    const last = workout.exercises[0].sets[2];
    const edited = await http
      .patch(`/api/me/workouts/${up.workoutId}`)
      .set(auth)
      .send({ sets: [{ setLogId: last.id, load: 40, reps: 10 }] })
      .expect(200);
    expect(edited.body.results[0]).toMatchObject({ nextLoad: 40, suggestion: 'hold' });
    expect((await slotOf(auth)).prescribedLoad).toBe(40);

    await http
      .patch(`/api/me/workouts/${up.workoutId}`)
      .set(auth)
      .send({ sets: [{ setLogId: last.id, load: 40, reps: 12 }] })
      .expect(200);
    expect((await slotOf(auth)).prescribedLoad).toBe(42.5);
    await http.delete(`/api/me/workouts/${up.workoutId}`).set(auth).expect(204);
    expect((await slotOf(auth)).prescribedLoad).toBe(40);
  });

  it('dumbbells grow by the step in the profile: 2 by default, 1 when set', async () => {
    const two = await start('dumbbell-2', curlDouble);
    await log(two, 16, [12, 12, 12]);
    expect((await log(two, 16, [12, 12, 12])).results[0].nextLoad).toBe(18);

    const one = await start('dumbbell-1', curlDouble);
    const me = await http.patch('/api/me').set(one).send({ dumbbellStep: 1 }).expect(200);
    expect(me.body.dumbbellStep).toBe(1);
    await http.patch('/api/me').set(one).send({ dumbbellStep: 3 }).expect(400);
    await log(one, 16, [12, 12, 12]);
    expect((await log(one, 16, [12, 12, 12])).results[0].nextLoad).toBe(17);
  });
});
