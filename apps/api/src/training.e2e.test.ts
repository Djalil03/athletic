/**
 * End-to-end: register → start the streetlifting programme → today's plan → log workouts.
 * Needs a migrated + seeded database (DATABASE_URL); skipped otherwise.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';

const hasDb = Boolean(process.env.DATABASE_URL);
/** Local dates are checked against UTC today (−2 / +1 days); UTC today is always inside. */
const localDate = new Date().toISOString().slice(0, 10);

describe.skipIf(!hasDb)('training loop', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let auth: { authorization: string };
  let ex: Record<string, string>;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());

    const reg = await http
      .post('/api/auth/register')
      .send({ email: `e2e-${Date.now()}@example.com`, password: 'password123', displayName: 'E2E' })
      .expect(201);
    auth = { authorization: `Bearer ${reg.body.accessToken}` };

    const list = await http.get('/api/exercises').set(auth).expect(200);
    ex = Object.fromEntries(list.body.map((e: { slug: string; id: string }) => [e.slug, e.id]));
  });

  afterAll(async () => {
    await app?.close();
  });

  it('rejects anonymous requests and reused refresh tokens', async () => {
    await http.get('/api/me').expect(401);
    const reg = await http
      .post('/api/auth/register')
      .send({ email: `e2e-r-${Date.now()}@example.com`, password: 'password123', displayName: 'R' })
      .expect(201);
    await http.post('/api/auth/refresh').send({ refreshToken: reg.body.refreshToken }).expect(200);
    await http.post('/api/auth/refresh').send({ refreshToken: reg.body.refreshToken }).expect(401);
  });

  it('plans from 1RM; inside a block a session does not change it (task 009)', async () => {
    const programs = await http.get('/api/programs').set(auth).expect(200);
    const street = programs.body.find((p: { slug: string }) => p.slug === 'streetlifting');
    expect(street).toBeDefined();

    // The programme card shows the wave of the first variant: 3 blocks × 4 weeks, deload last.
    const detail = (await http.get('/api/programs/streetlifting').set(auth).expect(200)).body;
    expect(detail.variants[0]).toBe('strength');
    expect(detail.cycle).toHaveLength(12);
    expect(detail.cycle.slice(0, 4).map((w: { phase: string }) => w.phase)).toEqual([
      'accumulation',
      'intensification',
      'realization',
      'deload',
    ]);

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

    const today = (await http.get('/api/me/today').set(auth).expect(200)).body;
    expect(today.sessionKey).toBe('A');
    expect(today.cycle).toEqual(detail.cycle);
    expect(today.userProgram.position).toMatchObject({ block: 0, week: 0 });
    const pull = today.exercises[0];
    expect(pull.exercise.slug).toBe('weighted-pull-up');
    expect([pull.sets, pull.repsMin, pull.repsMax]).toEqual([3, 6, 8]);
    expect(pull.prescribedLoad).toBeGreaterThan(0);
    expect(pull.totalLoad).toBe(80 + pull.prescribedLoad);

    const done = await http
      .post('/api/me/workouts')
      .set(auth)
      .send({
        clientId: randomUUID(),
        performedOn: localDate,
        userProgramId: today.userProgram.id,
        sessionId: today.sessionId,
        readiness: 'green',
        exercises: today.exercises.map(
          (e: {
            sessionExerciseId: string;
            exercise: { id: string };
            sets: number;
            repsMin: number;
            prescribedLoad: number;
          }) => ({
            sessionExerciseId: e.sessionExerciseId,
            exerciseId: e.exercise.id,
            sets: Array.from({ length: e.sets }, () => ({
              load: e.prescribedLoad,
              reps: e.repsMin,
            })),
          }),
        ),
      })
      .expect(201);
    // Streetlifting strength is a wave review: everything done, the 1RM stays until the review.
    for (const r of done.body.results) {
      expect(r.outcome).toBe('complete');
      expect(r.oneRepMaxAfter).toBe(r.oneRepMaxBefore);
    }

    // Same session can't be logged twice.
    await http
      .post('/api/me/workouts')
      .set(auth)
      .send({
        clientId: randomUUID(),
        performedOn: localDate,
        userProgramId: today.userProgram.id,
        sessionId: today.sessionId,
        readiness: 'green',
        exercises: [],
      })
      .expect(400);

    const dayB = (await http.get('/api/me/today').set(auth).expect(200)).body;
    expect(dayB.sessionKey).toBe('B');
    const dip = dayB.exercises[0];
    const missed = await http
      .post('/api/me/workouts')
      .set(auth)
      .send({
        clientId: randomUUID(),
        performedOn: localDate,
        userProgramId: dayB.userProgram.id,
        sessionId: dayB.sessionId,
        readiness: 'red',
        exercises: [
          {
            sessionExerciseId: dip.sessionExerciseId,
            exerciseId: dip.exercise.id,
            sets: [
              { load: dip.prescribedLoad, reps: 6 },
              { load: dip.prescribedLoad, reps: 4 },
              { load: dip.prescribedLoad, reps: 3 },
            ],
          },
        ],
      })
      .expect(201);
    // A miss is recorded as a fact for the review, the 1RM is not lowered.
    expect(missed.body.results[0].outcome).toBe('miss');
    expect(missed.body.results[0].oneRepMaxAfter).toBe(missed.body.results[0].oneRepMaxBefore);
  });

  it('lets the first session define the 1RM for an exercise of choice', async () => {
    const legs = (await http.get('/api/me/today').set(auth).expect(200)).body;
    expect(legs.sessionKey).toBe('legs');
    const slot = legs.exercises[0];
    expect(slot.needsOneRepMax).toBe(true);
    expect(slot.alternatives.length).toBeGreaterThan(0);

    const res = await http
      .post('/api/me/workouts')
      .set(auth)
      .send({
        clientId: randomUUID(),
        performedOn: localDate,
        userProgramId: legs.userProgram.id,
        sessionId: legs.sessionId,
        readiness: 'orange',
        exercises: [
          {
            sessionExerciseId: slot.sessionExerciseId,
            exerciseId: ex['leg-press'],
            sets: [{ load: 120, reps: 10 }],
          },
        ],
      })
      .expect(201);
    expect(res.body.results[0].outcome).toBe('firstSession');
    expect(res.body.results[0].oneRepMaxAfter).toBeGreaterThan(120);
  });
});
