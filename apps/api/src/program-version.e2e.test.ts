/**
 * End-to-end: the athlete's own version of a programme (task 017, SPEC notebook P1–P3) —
 * changes of a workout remembered, the next sessions follow them, the author's template stays
 * the same for everyone else, "back as the author has it". Bench press stands in for "dips on a
 * machine" (the seed has no such exercise). The users and the test programme are removed in
 * afterAll. Needs a migrated + seeded database (DATABASE_URL); skipped otherwise.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { programs, users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
const localDate = new Date().toISOString().slice(0, 10);

interface Planned {
  sessionExerciseId: string;
  source: 'template' | 'added';
  exercise: { id: string; slug: string };
  role: string;
  sets: number;
  repsMin: number | null;
  prescribedLoad: number | null;
}
interface Today {
  sessionKey: string;
  sessionId: string;
  userProgram: { id: string; overridesCount: number };
  exercises: Planned[];
}
interface Change {
  index: number;
  kind: string;
  slotId: string | null;
  exercise: { name: string } | null;
  previous: { name: string } | null;
  sets: number | null;
  previousSets: number | null;
}
type Auth = { authorization: string };
type Logged = { sessionExerciseId?: string; exerciseId: string; sets: number };

describe.skipIf(!hasDb)('the athlete’s version of a programme', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  let ex: Record<string, string>;
  let streetId: string;
  let key: Record<string, string>;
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
  const startUser = async (
    name: string,
    programId = streetId,
    choices?: Record<string, string>,
  ) => {
    const { auth } = await register(name);
    await http
      .post('/api/me/programs')
      .set(auth)
      .send({
        programId,
        variant: 'strength',
        startedOn: localDate,
        bodyweightKg: 80,
        oneRepMaxes: [
          { exerciseId: ex['weighted-pull-up'], set: { load: 40, reps: 3 } },
          { exerciseId: ex['weighted-dip'], set: { load: 60, reps: 3 } },
        ],
        choices,
      })
      .expect(201);
    return auth;
  };
  const plan = async (auth: Auth, sessionKey: string, keys = key) =>
    (await http.get(`/api/me/today/sessions/${keys[sessionKey]}`).set(auth).expect(200))
      .body as Today;
  const bySlug = (day: Today, slug: string) => day.exercises.find((e) => e.exercise.slug === slug);
  /** Logs a session as given (exercise, slot, number of sets), each set 20 kg × 8 or to plan. */
  const log = async (auth: Auth, day: Today, exercises: Logged[]) =>
    (
      await http
        .post('/api/me/workouts')
        .set(auth)
        .send({
          clientId: randomUUID(),
          performedOn: localDate,
          userProgramId: day.userProgram.id,
          sessionId: day.sessionId,
          readiness: 'green',
          exercises: exercises.map((e) => {
            const p = day.exercises.find((x) => x.sessionExerciseId === e.sessionExerciseId);
            return {
              ...e,
              sets: Array.from({ length: e.sets }, () => ({
                load: p?.prescribedLoad ?? 20,
                reps: p?.repsMin ?? 8,
              })),
            };
          }),
        })
        .expect(201)
    ).body.workoutId as string;
  /** The day to plan, every slot as planned. */
  const asPlanned = (day: Today): Logged[] =>
    day.exercises.map((e) => ({
      sessionExerciseId: e.sessionExerciseId,
      exerciseId: e.exercise.id,
      sets: e.sets,
    }));
  const changesOf = async (auth: Auth, workoutId: string) =>
    (await http.get(`/api/me/workouts/${workoutId}/changes`).set(auth).expect(200))
      .body as Change[];
  const rememberAll = async (auth: Auth, workoutId: string) => {
    const changes = await changesOf(auth, workoutId);
    return http
      .post('/api/me/program/overrides')
      .set(auth)
      .send({ workoutId, changes: changes.map((c) => c.index) })
      .expect(200);
  };

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
    const probe = await register('probe');
    const list = await http.get('/api/exercises').set(probe.auth).expect(200);
    ex = Object.fromEntries(list.body.map((e: { slug: string; id: string }) => [e.slug, e.id]));
    const all = await http.get('/api/programs').set(probe.auth).expect(200);
    streetId = all.body.find((p: { slug: string }) => p.slug === 'streetlifting').id;
    const detail = await http.get(`/api/programs/${streetId}`).set(probe.auth).expect(200);
    key = Object.fromEntries(
      detail.body.sessions.map((s: { key: string; id: string }) => [s.key, s.id]),
    );
    const a = await register('version-admin');
    await db.update(users).set({ role: 'admin' }).where(eq(users.id, a.id));
    const login = await http
      .post('/api/auth/login')
      .send({ email: `e2e-version-admin-${run}@example.com`, password: 'password123' })
      .expect(200);
    admin = { authorization: `Bearer ${login.body.accessToken}` };
  });

  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    if (createdPrograms.length)
      await db.delete(programs).where(inArray(programs.id, createdPrograms));
    await app?.close();
  });

  it('dips replaced in B and remembered: the next B has the new main lift, reviewed with an increment', async () => {
    const auth = await startUser('replace');
    const other = await startUser('other');
    const b0 = await plan(auth, 'B');
    const dips = bySlug(b0, 'weighted-dip')!;
    const workoutId = await log(
      auth,
      b0,
      asPlanned(b0).map((e) =>
        e.sessionExerciseId === dips.sessionExerciseId
          ? { ...e, exerciseId: ex['bench-press'] }
          : e,
      ),
    );
    const changes = await changesOf(auth, workoutId);
    expect(changes).toEqual([
      expect.objectContaining({
        index: 0,
        kind: 'replace',
        slotId: dips.sessionExerciseId,
        exercise: expect.objectContaining({ id: ex['bench-press'] }),
        previous: expect.objectContaining({ id: ex['weighted-dip'] }),
      }),
    ]);
    const remembered = await rememberAll(auth, workoutId);
    expect(remembered.body).toEqual([
      expect.objectContaining({
        slotId: dips.sessionExerciseId,
        source: 'template',
        exercise: expect.objectContaining({ id: ex['bench-press'] }),
        authorExercise: expect.objectContaining({ id: ex['weighted-dip'] }),
      }),
    ]);
    // The same request again: the same version.
    const again = await rememberAll(auth, workoutId);
    expect(again.body).toEqual(remembered.body);

    await http.post('/api/me/week/advance').set(auth).send({ block: 0, week: 0 }).expect(200);
    const b1 = await plan(auth, 'B');
    const main = b1.exercises.find((e) => e.sessionExerciseId === dips.sessionExerciseId)!;
    expect(main).toMatchObject({ role: 'main', exercise: { slug: 'bench-press' } });
    expect(b1.userProgram.overridesCount).toBe(1);
    // Another athlete on the same programme: the author's dips.
    expect(bySlug(await plan(other, 'B'), 'weighted-dip')?.role).toBe('main');

    // The rest of the block with the new lift; the review offers it an increment as a main lift.
    for (let week = 1; week < 4; week++) {
      await log(auth, await plan(auth, 'B'), asPlanned(await plan(auth, 'B')));
      await http.post('/api/me/week/advance').set(auth).send({ block: 0, week }).expect(200);
    }
    const review = (await http.get('/api/me/cycle-review').set(auth).expect(200)).body;
    const bench = review.exercises.find(
      (e: { exerciseId: string }) => e.exerciseId === ex['bench-press'],
    );
    expect(bench).toBeDefined();
    expect(bench.options).toEqual([0, 2.5, 5]);
    expect(
      review.exercises.some((e: { exerciseId: string }) => e.exerciseId === ex['weighted-dip']),
    ).toBe(false);
  });

  it('+1 set of calves and the gripper left out, remembered: 4 sets of calves, no gripper next week', async () => {
    const auth = await startUser('sets');
    const legs = await plan(auth, 'legs');
    const calves = bySlug(legs, 'standing-calf-raise')!;
    const legsId = await log(
      auth,
      legs,
      asPlanned(legs).map((e) =>
        e.sessionExerciseId === calves.sessionExerciseId ? { ...e, sets: 4 } : e,
      ),
    );
    const arm = await plan(auth, 'arm1');
    const gripper = bySlug(arm, 'gripper')!;
    const armId = await log(
      auth,
      arm,
      asPlanned(arm).filter((e) => e.sessionExerciseId !== gripper.sessionExerciseId),
    );
    expect((await changesOf(auth, legsId)).map((c) => [c.kind, c.sets, c.previousSets])).toEqual([
      ['sets', 4, 3],
    ]);
    expect((await changesOf(auth, armId)).map((c) => c.kind)).toEqual(['hide']);
    await rememberAll(auth, legsId);
    const version = (await rememberAll(auth, armId)).body;
    expect(version).toHaveLength(2);

    await http.post('/api/me/week/advance').set(auth).send({ block: 0, week: 0 }).expect(200);
    expect(bySlug(await plan(auth, 'legs'), 'standing-calf-raise')?.sets).toBe(4);
    expect(bySlug(await plan(auth, 'arm1'), 'gripper')).toBeUndefined();

    // Back as the author has it: one slot, then everything.
    const one = await http
      .post('/api/me/program/overrides/reset')
      .set(auth)
      .send({ slotIds: [gripper.sessionExerciseId] })
      .expect(200);
    expect(one.body.map((i: { slotId: string }) => i.slotId)).toEqual([calves.sessionExerciseId]);
    expect(bySlug(await plan(auth, 'arm1'), 'gripper')).toBeDefined();
    expect(bySlug(await plan(auth, 'legs'), 'standing-calf-raise')?.sets).toBe(4);
    const none = await http.post('/api/me/program/overrides/reset').set(auth).send({}).expect(200);
    expect(none.body).toEqual([]);
    expect(bySlug(await plan(auth, 'legs'), 'standing-calf-raise')?.sets).toBe(3);
  });

  it('an added exercise remembered is an own slot: in the plan without weight, logged in it', async () => {
    const auth = await startUser('own');
    const legs = await plan(auth, 'legs');
    const workoutId = await log(auth, legs, [
      ...asPlanned(legs),
      { exerciseId: ex['leg-curl'], sets: 3 },
    ]);
    const [add] = await changesOf(auth, workoutId);
    expect(add).toMatchObject({ kind: 'add', sets: 3, exercise: { name: expect.any(String) } });
    await rememberAll(auth, workoutId);
    await http.post('/api/me/week/advance').set(auth).send({ block: 0, week: 0 }).expect(200);

    const next = await plan(auth, 'legs');
    const own = bySlug(next, 'leg-curl')!;
    expect(own).toMatchObject({
      source: 'added',
      sessionExerciseId: add.slotId,
      role: 'accessory',
      sets: 3,
      repsMin: null,
      prescribedLoad: null,
    });
    // Done again as it is: no changes left to remember.
    const second = await log(auth, next, asPlanned(next));
    expect(await changesOf(auth, second)).toEqual([]);
  });

  it('a change the workout does not have, or another athlete’s workout, is refused', async () => {
    const auth = await startUser('refused');
    const a = await plan(auth, 'A');
    const workoutId = await log(auth, a, asPlanned(a));
    const bad = await http
      .post('/api/me/program/overrides')
      .set(auth)
      .send({ workoutId, changes: [0] })
      .expect(400);
    expect(bad.body.message).toBe('invalid_overrides');
    const stranger = await startUser('stranger');
    await http
      .post('/api/me/program/overrides')
      .set(stranger)
      .send({ workoutId, changes: [] })
      .expect(404);
  });

  it('a slot the author removes takes its edit with it; the plan still builds', async () => {
    const name = `E2E версия ${run}`;
    const straight = (sets: number, reps: number) => ({ type: 'straight', sets, reps });
    const slot = (exerciseId: string, reps: number) => ({
      exerciseId,
      role: 'main',
      alternativeIds: [],
      groupId: null,
      rules: { strength: straight(3, reps) },
      modifiers: null,
    });
    const createdProgram = await http
      .post('/api/admin/programs')
      .set(admin)
      .send({
        slug: `e2e-version-${run}`,
        tier: 'base',
        sport: 'test',
        variants: ['strength'],
        weeksPerBlock: 2,
        blocks: 1,
        translations: [{ locale: 'ru', name, description: null }],
        sessions: [
          {
            key: 'A',
            translations: [{ locale: 'ru', name: 'A' }],
            exercises: [slot(ex['back-squat'], 5), slot(ex['leg-press'], 10)],
          },
        ],
      })
      .expect(201);
    const programId = createdProgram.body.id as string;
    createdPrograms.push(programId);
    const own = { A: createdProgram.body.sessions[0].id as string };

    const auth = await startUser('removed', programId);
    const a = await plan(auth, 'A', own);
    const press = bySlug(a, 'leg-press')!;
    const workoutId = await log(
      auth,
      a,
      asPlanned(a).map((e) =>
        e.sessionExerciseId === press.sessionExerciseId ? { ...e, sets: 5 } : e,
      ),
    );
    expect((await rememberAll(auth, workoutId)).body).toHaveLength(1);

    // The author takes the leg press out of the session.
    const current = (await http.get(`/api/admin/programs/${programId}`).set(admin).expect(200))
      .body;
    await http
      .put(`/api/admin/programs/${programId}`)
      .set(admin)
      .send({
        slug: current.slug,
        tier: current.tier,
        sport: current.sport,
        variants: current.variants,
        weeksPerBlock: current.weeksPerBlock,
        blocks: current.blocks,
        translations: current.translations,
        sessions: current.sessions.map(
          (s: {
            id: string;
            key: string;
            translations: unknown[];
            exercises: Record<string, unknown>[];
          }) => ({
            id: s.id,
            key: s.key,
            translations: s.translations,
            exercises: s.exercises
              .filter((e) => e.id !== press.sessionExerciseId)
              .map(({ position: _p, ...e }) => e),
          }),
        ),
      })
      .expect(200);
    const after = (await http.get('/api/me/today').set(auth).expect(200)).body as Today;
    expect(after.exercises.map((e) => e.exercise.slug)).toEqual(['back-squat']);
    expect(after.userProgram.overridesCount).toBe(0);
    expect((await http.get('/api/me/program/overrides').set(auth).expect(200)).body).toEqual([]);
  });

  it('the exercise chosen at the start for an "of choice" slot is in their version and in the plan', async () => {
    const legsSlot = (await plan(await startUser('peek'), 'legs')).exercises[0];
    const auth = await startUser('choice', streetId, {
      [legsSlot.sessionExerciseId]: ex['leg-press'],
    });
    const legs = await plan(auth, 'legs');
    expect(legs.exercises[0]).toMatchObject({
      sessionExerciseId: legsSlot.sessionExerciseId,
      exercise: { slug: 'leg-press' },
    });
    const version = (await http.get('/api/me/program/overrides').set(auth).expect(200)).body;
    expect(version).toEqual([
      expect.objectContaining({
        slotId: legsSlot.sessionExerciseId,
        exercise: expect.objectContaining({ id: ex['leg-press'] }),
      }),
    ]);
  });
});
