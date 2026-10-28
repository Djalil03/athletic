/**
 * End-to-end: «мои тренировки» and «моя программа» (task 037, SPEC programs 5 and 8) — a free
 * workout saved as one's own, a programme of two of them run week after week without an end, an
 * edit reaching the next session, deleting one that a programme has, another athlete kept out,
 * and one's own workout run on its own with its weights. Users are removed in afterAll (their
 * programmes go with them). Needs a migrated + seeded database (DATABASE_URL); skipped otherwise.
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
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
const localDate = new Date().toISOString().slice(0, 10);

type Auth = { authorization: string };
interface MyWorkout {
  id: string;
  name: string;
  inPrograms: number;
  exercises: {
    id: string;
    exercise: { id: string; slug: string };
    sets: number;
    repsMin: number;
    repsMax: number;
  }[];
}
interface Today {
  sessionId: string;
  sessionName: string;
  cycle: unknown[];
  userProgram: {
    id: string;
    position: { block: number; week: number; blocks: number | null };
    status: string;
  };
  week: { items: { sessionId: string; name: string; status: string }[] };
  exercises: {
    sessionExerciseId: string;
    exercise: { id: string };
    sets: number;
    repsMin: number;
    repsMax: number;
    prescribedLoad: number | null;
    pickWeight: unknown;
    weightRule: string | null;
  }[];
}

describe.skipIf(!hasDb)('my workouts and my programme', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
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
  const free = async (
    auth: Auth,
    exercises: {
      exerciseId: string;
      sets: { load: number; reps: number }[];
      sessionExerciseId?: string;
    }[],
    sourceSessionId?: string,
  ) =>
    (
      await http
        .post('/api/me/workouts')
        .set(auth)
        .send({
          clientId: randomUUID(),
          kind: 'free',
          performedOn: localDate,
          exercises,
          ...(sourceSessionId && { sourceSessionId }),
        })
        .expect(201)
    ).body as { workoutId: string };
  const make = async (
    auth: Auth,
    name: string,
    exercises: { exerciseId: string; sets: number }[],
  ) =>
    (
      await http
        .post('/api/me/my-workouts')
        .set(auth)
        .send({ name, exercises: exercises.map((e) => ({ ...e, repsMin: 8, repsMax: 12 })) })
        .expect(201)
    ).body as MyWorkout;
  const today = async (auth: Auth) =>
    (await http.get('/api/me/today').set(auth).expect(200)).body as Today;
  /** The session shown, every planned set at the bottom of the range with this weight. */
  const logToday = async (auth: Auth, load = 40) => {
    const day = await today(auth);
    await http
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
            load: e.prescribedLoad ?? load,
            reps: e.repsMin,
          })),
        })),
      })
      .expect(201);
    return day;
  };

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
    ex = await exerciseIds(app);
  });

  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    await app?.close();
  });

  it('a free workout saved as one’s own: the same exercises in order, as many sets, 8–12', async () => {
    const auth = await register('mine-save');
    const { workoutId } = await free(auth, [
      {
        exerciseId: ex['bench-press'],
        sets: [
          { load: 60, reps: 8 },
          { load: 60, reps: 8 },
          { load: 60, reps: 7 },
        ],
      },
      {
        exerciseId: ex['hammer-curl'],
        sets: [
          { load: 14, reps: 12 },
          { load: 14, reps: 10 },
        ],
      },
    ]);
    const saved = await http
      .post('/api/me/my-workouts')
      .set(auth)
      .send({ name: 'Жим и руки', fromWorkoutId: workoutId })
      .expect(201);
    expect(saved.body).toMatchObject({
      name: 'Жим и руки',
      inPrograms: 0,
      exercises: [
        { exercise: { slug: 'bench-press' }, sets: 3, repsMin: 8, repsMax: 12 },
        { exercise: { slug: 'hammer-curl' }, sets: 2, repsMin: 8, repsMax: 12 },
      ],
    });
    expect((await http.get('/api/me/my-workouts').set(auth).expect(200)).body).toHaveLength(1);

    const bad = await http
      .post('/api/me/my-workouts')
      .set(auth)
      .send({
        name: ' ',
        exercises: [{ exerciseId: ex['bench-press'], sets: 0, repsMin: 12, repsMax: 8 }],
      })
      .expect(400);
    expect(bad.body.message).toBe('invalid_session');
    expect(bad.body.details).toEqual(
      expect.arrayContaining([
        { path: 'name', code: 'required' },
        { path: 'exercises.0.sets', code: 'sets_out_of_range' },
        { path: 'exercises.0.repsMax', code: 'min_greater_than_max' },
      ]),
    );
  });

  it('my programme of two: a week of two, then the next one, and it never ends; an edit reaches the next session', async () => {
    const auth = await register('mine-program');
    const a = await make(auth, 'Верх', [
      { exerciseId: ex['bench-press'], sets: 3 },
      { exerciseId: ex['barbell-curl'], sets: 2 },
    ]);
    const b = await make(auth, 'Низ', [{ exerciseId: ex['back-squat'], sets: 3 }]);
    const started = await http
      .post('/api/me/my-programs')
      .set(auth)
      .send({ name: 'Мой сплит', sessionIds: [a.id, b.id], method: 'double', startedOn: localDate })
      .expect(201);
    expect(started.body).toMatchObject({
      programName: 'Мой сплит',
      status: 'active',
      position: { blocks: null },
    });

    const first = await today(auth);
    expect(first.week.items.map((i) => i.name)).toEqual(['Верх', 'Низ']);
    // Endless: no wave.
    expect(first.cycle).toEqual([]);
    expect(first.exercises[0]).toMatchObject({
      sets: 3,
      repsMin: 8,
      repsMax: 12,
      weightRule: 'double',
      pickWeight: { targetReps: 12 },
    });

    // Three weeks: two sessions each, the week closes by itself, the programme goes on.
    for (let week = 0; week < 3; week++) {
      await logToday(auth);
      await logToday(auth);
    }
    const later = await today(auth);
    expect(later.userProgram.status).toBe('active');
    expect(later.userProgram.position).toMatchObject({ block: 3, week: 0 });
    expect(later.exercises[0].prescribedLoad).toBe(40);

    // Edited: four sets of bench press from the next session on.
    const edited = await http
      .put(`/api/me/my-workouts/${a.id}`)
      .set(auth)
      .send({
        name: 'Верх',
        exercises: a.exercises.map((e) => ({
          id: e.id,
          exerciseId: e.exercise.id,
          sets: e.exercise.slug === 'bench-press' ? 4 : e.sets,
          repsMin: 8,
          repsMax: 12,
        })),
      })
      .expect(200);
    expect(edited.body.inPrograms).toBe(1);
    const next = await today(auth);
    expect(next.sessionName).toBe('Верх');
    // The same slot: the weight stays with it.
    expect(next.exercises[0]).toMatchObject({ sets: 4, prescribedLoad: 40 });

    // In a programme: it cannot go.
    const refused = await http.delete(`/api/me/my-workouts/${a.id}`).set(auth).expect(409);
    expect(refused.body.message).toBe('session_in_program');

    // The week changed: just «Низ» — and the programme runs it next.
    await http
      .put(`/api/me/my-programs/${started.body.programId}`)
      .set(auth)
      .send({ name: 'Только низ', sessionIds: [b.id], method: 'none' })
      .expect(204);
    const changed = await today(auth);
    expect(changed.week.items.map((i) => i.name)).toEqual(['Низ']);
    // «Просто записывать»: the range, no weights.
    expect(changed.exercises[0]).toMatchObject({
      weightRule: null,
      prescribedLoad: null,
      pickWeight: null,
    });
    await http.delete(`/api/me/my-workouts/${a.id}`).set(auth).expect(204);
  });

  it('another athlete neither sees nor opens them', async () => {
    const owner = await register('mine-owner');
    const other = await register('mine-other');
    const w = await make(owner, 'Моя', [{ exerciseId: ex['bench-press'], sets: 3 }]);
    const program = await http
      .post('/api/me/my-programs')
      .set(owner)
      .send({ name: 'Моя программа', sessionIds: [w.id], method: 'double', startedOn: localDate })
      .expect(201);

    expect((await http.get('/api/me/my-workouts').set(other).expect(200)).body).toEqual([]);
    const body = { name: 'Чужая', exercises: [] };
    await http.put(`/api/me/my-workouts/${w.id}`).set(other).send(body).expect(404);
    await http.delete(`/api/me/my-workouts/${w.id}`).set(other).expect(404);
    await http.post(`/api/me/my-workouts/${w.id}/start`).set(other).expect(404);
    await http.get(`/api/programs/${program.body.programId}`).set(other).expect(404);
    await http
      .put(`/api/me/my-programs/${program.body.programId}`)
      .set(other)
      .send({ name: 'x', sessionIds: [w.id], method: 'none' })
      .expect(404);
    const stolen = await http
      .post('/api/me/my-programs')
      .set(other)
      .send({ name: 'x', sessionIds: [w.id], method: 'double', startedOn: localDate })
      .expect(400);
    expect(stolen.body.details).toEqual([{ path: 'sessionIds.0', code: 'unknown_session' }]);
    // Not in the catalogue for anyone, the owner's container of workouts neither.
    const list = (await http.get('/api/programs').set(other).expect(200)).body as { id: string }[];
    expect(list.map((p) => p.id)).not.toContain(program.body.programId);
    const mine = (await http.get('/api/programs').set(owner).expect(200)).body as {
      slug: string;
    }[];
    expect(mine.some((p) => p.slug.startsWith('library-'))).toBe(false);
  });

  it('my workout run on its own: its plan, and its weight moves by double progression', async () => {
    const auth = await register('mine-start');
    const w = await make(auth, 'Жим', [{ exerciseId: ex['bench-press'], sets: 3 }]);
    const plan = (await http.post(`/api/me/my-workouts/${w.id}/start`).set(auth).expect(200)).body;
    expect(plan).toMatchObject({
      sessionId: w.id,
      name: 'Жим',
      exercises: [
        { sets: 3, repsMin: 8, repsMax: 12, pickWeight: { targetReps: 12 }, prescribedLoad: null },
      ],
    });
    const slot = plan.exercises[0].sessionExerciseId as string;
    const log = (reps: number) =>
      free(
        auth,
        [
          {
            sessionExerciseId: slot,
            exerciseId: ex['bench-press'],
            sets: [reps, reps, reps].map((r) => ({ load: 50, reps: r })),
          },
        ],
        w.id,
      );
    await log(10);
    const second = (await http.post(`/api/me/my-workouts/${w.id}/start`).set(auth).expect(200))
      .body;
    expect(second.exercises[0]).toMatchObject({ prescribedLoad: 50, pickWeight: null });
    await log(12);
    const third = (await http.post(`/api/me/my-workouts/${w.id}/start`).set(auth).expect(200)).body;
    expect(third.exercises[0].prescribedLoad).toBe(52.5);
    // It is not a programme: nothing runs.
    expect((await http.get('/api/me/today').set(auth).expect(200)).text).toBe('');
  });

  it('12/12/12 of my workout: the result says the next weight; an edit and a delete move it back (046)', async () => {
    const auth = await register('mine-result');
    const w = await make(auth, 'Жим', [{ exerciseId: ex['bench-press'], sets: 3 }]);
    const start = async () =>
      (await http.post(`/api/me/my-workouts/${w.id}/start`).set(auth).expect(200)).body as {
        exercises: { sessionExerciseId: string; prescribedLoad: number | null }[];
      };
    const slot = (await start()).exercises[0].sessionExerciseId;
    const log = async (reps: number) =>
      (
        await http
          .post('/api/me/workouts')
          .set(auth)
          .send({
            clientId: randomUUID(),
            kind: 'free',
            performedOn: localDate,
            sourceSessionId: w.id,
            exercises: [
              {
                sessionExerciseId: slot,
                exerciseId: ex['bench-press'],
                sets: [reps, reps, reps].map((r) => ({ load: 50, reps: r })),
              },
            ],
          })
          .expect(201)
      ).body as {
        workoutId: string;
        results: { nextLoad: number | null; suggestion: string | null; oneRepMaxAfter: null }[];
      };
    const first = await log(10);
    expect(first.results).toMatchObject([{ suggestion: 'start', nextLoad: 50 }]);
    const top = await log(12);
    expect(top.results).toMatchObject([
      { suggestion: 'increase', nextLoad: 52.5, oneRepMaxAfter: null },
    ]);
    expect((await start()).exercises[0].prescribedLoad).toBe(52.5);

    // The correction down to 10: the weight holds at 50.
    const logged = (await http.get(`/api/me/workouts/${top.workoutId}`).set(auth).expect(200))
      .body as { exercises: { sets: { id: string }[] }[] };
    const edited = await http
      .patch(`/api/me/workouts/${top.workoutId}`)
      .set(auth)
      .send({
        sets: logged.exercises[0].sets.map((s) => ({ setLogId: s.id, load: 50, reps: 10 })),
      })
      .expect(200);
    expect(edited.body.results).toMatchObject([{ suggestion: 'hold', nextLoad: 50 }]);
    expect((await start()).exercises[0].prescribedLoad).toBe(50);

    // The delete: back to what the first workout left.
    await http
      .patch(`/api/me/workouts/${top.workoutId}`)
      .set(auth)
      .send({
        sets: logged.exercises[0].sets.map((s) => ({ setLogId: s.id, load: 50, reps: 12 })),
      });
    expect((await start()).exercises[0].prescribedLoad).toBe(52.5);
    await http.delete(`/api/me/workouts/${top.workoutId}`).set(auth).expect(204);
    expect((await start()).exercises[0].prescribedLoad).toBe(50);
  });
});
