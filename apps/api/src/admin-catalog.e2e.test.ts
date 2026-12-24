/**
 * End-to-end: the admin edits exercises and programmes; users running a programme see the edits
 * on their next session without losing their choices. Everything this test creates is removed
 * in afterAll. Needs a migrated + seeded database (DATABASE_URL); skipped otherwise.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { exercises, programs, users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
/** Local dates are checked against UTC today (−2 / +1 days); UTC today is always inside. */
const localDate = new Date().toISOString().slice(0, 10);
// Unique per file: e2e files run in parallel, Date.now() alone can repeat across them.
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;

describe.skipIf(!hasDb)('admin catalogue', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  let admin: { authorization: string };
  let user: { authorization: string };
  const created = { users: [] as string[], programs: [] as string[], exercises: [] as string[] };

  const register = async (name: string) => {
    const email = `e2e-${name}-${run}@example.com`;
    const res = await http
      .post('/api/auth/register')
      .send({ email, password: 'password123', displayName: name })
      .expect(201);
    created.users.push(res.body.user.id);
    return { email, id: res.body.user.id as string, token: res.body.accessToken as string };
  };

  const exercise = (slug: string, extra: Record<string, unknown> = {}) => ({
    slug: `${slug}-${run}`,
    equipment: [],
    primaryMuscles: ['lats'],
    secondaryMuscles: [],
    movements: ['vertical-pull'],
    bodyweightLoaded: false,
    repTolerance: 1,
    translations: [{ locale: 'ru', name: slug, technique: null }],
    ...extra,
  });

  const createExercise = async (body: Record<string, unknown>) => {
    const res = await http.post('/api/admin/exercises').set(admin).send(body).expect(201);
    created.exercises.push(res.body.id);
    return res.body as { id: string; slug: string };
  };

  const straight = (sets: number, reps: number) => ({ type: 'straight', sets, reps });
  const slot = (exerciseId: string, rules: unknown, alternativeIds: string[] = []) => ({
    id: null,
    exerciseId,
    role: 'main',
    alternativeIds,
    groupId: null,
    rules: { strength: rules },
    modifiers: null,
  });
  const session = (key: string, exercises: unknown[]) => ({
    id: null,
    key,
    translations: [{ locale: 'ru', name: `Тренировка ${key}` }],
    exercises,
  });

  /** The admin GET response turned back into a PUT body (ids kept). */
  const toInput = (p: {
    slug: string;
    tier: string;
    sport: string;
    variants: string[];
    weeksPerBlock: number;
    blocks: number;
    translations: unknown[];
    sessions: {
      id: string;
      key: string;
      translations: unknown[];
      exercises: Record<string, unknown>[];
    }[];
  }) => ({
    slug: p.slug,
    tier: p.tier,
    sport: p.sport,
    variants: p.variants,
    weeksPerBlock: p.weeksPerBlock,
    blocks: p.blocks,
    translations: p.translations,
    sessions: p.sessions.map((s) => ({
      id: s.id,
      key: s.key,
      translations: s.translations,
      exercises: s.exercises.map(({ position: _position, ...e }) => e),
    })),
  });

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);

    const a = await register('catalog-admin');
    await db.update(users).set({ role: 'admin' }).where(eq(users.id, a.id));
    const login = await http
      .post('/api/auth/login')
      .send({ email: a.email, password: 'password123' })
      .expect(200);
    admin = { authorization: `Bearer ${login.body.accessToken}` };
    user = { authorization: `Bearer ${(await register('catalog-user')).token}` };
  });

  afterAll(async () => {
    if (db) {
      // Users first: their programmes, workouts and sets go with them (ON DELETE CASCADE).
      if (created.users.length) await db.delete(users).where(inArray(users.id, created.users));
      if (created.programs.length)
        await db.delete(programs).where(inArray(programs.id, created.programs));
      if (created.exercises.length)
        await db.delete(exercises).where(inArray(exercises.id, created.exercises));
    }
    await app?.close();
  });

  it('is closed to users', async () => {
    await http.get('/api/admin/exercises').set(user).expect(403);
    await http.get('/api/admin/programs').set(user).expect(403);
    await http.post('/api/admin/exercises').set(user).send(exercise('nope')).expect(403);
    await http.get('/api/admin/exercises').expect(401);
  });

  it('creates an exercise in three languages; it shows up in Kazakh', async () => {
    const row = await createExercise(
      exercise('one-arm-cable-row', {
        translations: [
          { locale: 'ru', name: 'Тяга одной рукой на блоке', technique: 'Спина прямая' },
          { locale: 'kk', name: 'Блокта бір қолмен тарту', technique: null },
          { locale: 'en', name: 'One-arm cable row', technique: null },
        ],
      }),
    );
    const kk = await http
      .get('/api/exercises')
      .query({ locale: 'kk', query: 'Блокта бір қолмен' })
      .set(user)
      .expect(200);
    expect(kk.body.items.find((e: { id: string }) => e.id === row.id).name).toBe(
      'Блокта бір қолмен тарту',
    );
    const list = await http.get('/api/admin/exercises').set(admin).expect(200);
    const mine = list.body.find((e: { id: string }) => e.id === row.id);
    expect(mine.translations).toHaveLength(3);
    expect(mine.missingLocales).toEqual([]);
  });

  it('reports invalid exercises per field', async () => {
    const res = await http
      .post('/api/admin/exercises')
      .set(admin)
      .send(
        exercise('Bad Slug', {
          repTolerance: 2,
          primaryMuscles: ['wings'],
          translations: [{ locale: 'kk', name: 'тек қазақша', technique: null }],
        }),
      )
      .expect(400);
    expect(res.body.message).toBe('invalid_exercise');
    expect(res.body.details).toEqual(
      expect.arrayContaining([
        { path: 'slug', code: 'invalid_slug' },
        { path: 'name.ru', code: 'required' },
        { path: 'primaryMuscles', code: 'unknown_value' },
        { path: 'repTolerance', code: 'out_of_range' },
      ]),
    );
  });

  it('keeps the catalogue fields: category, level, images, aliases; a form without them keeps them (task 023)', async () => {
    const body = exercise('hammer-curl', {
      equipment: ['dumbbells'],
      primaryMuscles: ['brachioradialis'],
      category: 'strength',
      level: 'beginner',
      mechanic: 'isolation',
      force: 'pull',
      images: [`exercises/hammer-curl-${run}/0.webp`],
      translations: [
        {
          locale: 'ru',
          name: 'Молотковые сгибания',
          technique: null,
          aliases: [' молотки ', 'молотки', 'молоток'],
          status: 'machine',
        },
      ],
    });
    const row = await createExercise(body);
    const created = (await http.get('/api/admin/exercises').set(admin).expect(200)).body.find(
      (e: { id: string }) => e.id === row.id,
    );
    expect(created).toMatchObject({
      category: 'strength',
      level: 'beginner',
      mechanic: 'isolation',
      force: 'pull',
      images: [`exercises/hammer-curl-${run}/0.webp`],
      source: 'athletic',
      sourceRef: null,
      hidden: false,
    });
    expect(created.translations[0]).toMatchObject({
      aliases: ['молотки', 'молоток'],
      status: 'machine',
    });

    // The form of 002 sends none of them: they stay; "hidden" is set on its own.
    const { slug: _slug, ...old } = exercise('hammer-curl', {
      primaryMuscles: ['brachioradialis'],
      translations: [{ locale: 'ru', name: 'Молотки', technique: null }],
    });
    const replaced = await http
      .put(`/api/admin/exercises/${row.id}`)
      .set(admin)
      .send({ ...old, hidden: true })
      .expect(200);
    expect(replaced.body).toMatchObject({
      level: 'beginner',
      images: created.images,
      hidden: true,
    });
    expect(replaced.body.translations[0]).toMatchObject({
      name: 'Молотки',
      aliases: ['молотки', 'молоток'],
      status: 'machine',
    });

    const bad = await http
      .post('/api/admin/exercises')
      .set(admin)
      .send(
        exercise('bad-catalogue', {
          category: 'yoga',
          level: 'master',
          equipment: ['ez-bar', 'spaceship'],
          images: ['../../etc/passwd'],
          translations: [{ locale: 'ru', name: 'x', technique: null, status: 'draft' }],
        }),
      )
      .expect(400);
    expect(bad.body.details).toEqual(
      expect.arrayContaining([
        { path: 'category', code: 'unknown_value' },
        { path: 'level', code: 'unknown_value' },
        { path: 'equipment', code: 'unknown_value' },
        { path: 'images', code: 'invalid_value' },
        { path: 'status.ru', code: 'unknown_value' },
      ]),
    );
  });

  it('edits a running programme: new weights at once, ids and user choices kept', async () => {
    const pull = await createExercise(
      exercise('pull', { bodyweightLoaded: true, repTolerance: 0.9 }),
    );
    const dip = await createExercise(exercise('dip', { bodyweightLoaded: true }));
    const press = await createExercise(exercise('press'));
    const squat = await createExercise(exercise('squat'));

    // Invalid rule: the error points at the week, not at the whole form.
    const bad = await http
      .post('/api/admin/programs')
      .set(admin)
      .send({
        slug: `e2e-bad-${run}`,
        tier: 'base',
        sport: 'test',
        variants: ['strength'],
        weeksPerBlock: 4,
        blocks: 1,
        translations: [{ locale: 'ru', name: 'Плохая', description: null }],
        sessions: [
          session('A', [slot(pull.id, { type: 'repWave', sets: 3, weeks: [{ reps: [8, 6] }] })]),
        ],
      })
      .expect(400);
    expect(bad.body.details).toEqual([
      { path: 'sessions.0.exercises.0.rules.strength.weeks.0.reps', code: 'min_greater_than_max' },
    ]);

    const name = `E2E программа ${run}`;
    const createdProgram = await http
      .post('/api/admin/programs')
      .set(admin)
      .send({
        slug: `e2e-${run}`,
        tier: 'base',
        sport: 'test',
        variants: ['strength'],
        weeksPerBlock: 4,
        blocks: 1,
        translations: [{ locale: 'ru', name, description: null }],
        sessions: [
          session('A', [slot(pull.id, straight(3, 8))]),
          session('B', [slot(dip.id, straight(3, 6)), slot(press.id, straight(3, 6))]),
          session('legs', [slot(press.id, straight(3, 10), [squat.id])]),
        ],
      })
      .expect(201);
    const programId: string = createdProgram.body.id;
    created.programs.push(programId);
    expect(createdProgram.body.missingLocales).toEqual(['kk', 'en']);

    // The user starts it, picks squats for legs, has a pull-up 1RM.
    const legsSlot = createdProgram.body.sessions[2].exercises[0].id;
    await http
      .post('/api/me/programs')
      .set(user)
      .send({
        startedOn: localDate,
        programId,
        variant: 'strength',
        bodyweightKg: 80,
        choices: { [legsSlot]: squat.id },
        oneRepMaxes: [{ exerciseId: pull.id, set: { load: 40, reps: 3 } }],
      })
      .expect(201);
    const before = (await http.get('/api/me/today').set(user).expect(200)).body;
    expect(before.sessionKey).toBe('A');

    // repTolerance 0.9 → 0.8: the very next plan is lighter.
    const pullRow = (await http.get('/api/admin/exercises').set(admin)).body.find(
      (e: { id: string }) => e.id === pull.id,
    );
    const {
      id: _id,
      slug: _slug,
      missingLocales: _m,
      source: _source,
      sourceRef: _ref,
      reviewPriority: _priority,
      updatedAt: opened,
      ...pullInput
    } = pullRow;
    await http
      .put(`/api/admin/exercises/${pull.id}`)
      .set(admin)
      .send({ ...pullInput, repTolerance: 0.8, expectedUpdatedAt: opened })
      .expect(200);
    const after = (await http.get('/api/me/today').set(user).expect(200)).body;
    expect(after.exercises[0].prescribedLoad).toBeLessThan(before.exercises[0].prescribedLoad);

    // Accessory of B → 4 × 5 with a 3 s pause; ids stay.
    const current = (await http.get(`/api/admin/programs/${programId}`).set(admin).expect(200))
      .body;
    const input = toInput(current);
    input.sessions[1].exercises[1] = {
      ...input.sessions[1].exercises[1],
      role: 'accessory',
      rules: { strength: straight(4, 5) },
      modifiers: { pause: { seconds: 3, at: 'bottom' } },
    };
    const saved = (
      await http.put(`/api/admin/programs/${programId}`).set(admin).send(input).expect(200)
    ).body;
    expect(saved.sessions.map((s: { id: string }) => s.id)).toEqual(
      current.sessions.map((s: { id: string }) => s.id),
    );
    expect(saved.sessions[1].exercises.map((e: { id: string }) => e.id)).toEqual(
      current.sessions[1].exercises.map((e: { id: string }) => e.id),
    );
    expect(saved.activeUsers).toBe(1);

    const log = async (t: {
      userProgram: { id: string };
      sessionId: string;
      exercises: { sessionExerciseId: string; exercise: { id: string } }[];
    }) =>
      http
        .post('/api/me/workouts')
        .set(user)
        .send({
          clientId: randomUUID(),
          performedOn: localDate,
          userProgramId: t.userProgram.id,
          sessionId: t.sessionId,
          readiness: 'green',
          exercises: t.exercises.map((e) => ({
            sessionExerciseId: e.sessionExerciseId,
            exerciseId: e.exercise.id,
            sets: [{ load: 10, reps: 5 }],
          })),
        })
        .expect(201);

    await log(after); // A done → B
    const b = (await http.get('/api/me/today').set(user).expect(200)).body;
    expect(b.sessionKey).toBe('B');
    expect(b.exercises[1]).toMatchObject({
      sets: 4,
      repsMin: 5,
      modifiers: { pause: { seconds: 3 } },
    });
    await log(b); // B done → legs, the chosen exercise survived the edit
    const legs = (await http.get('/api/me/today').set(user).expect(200)).body;
    expect(legs.sessionKey).toBe('legs');
    expect(legs.exercises[0].exercise.id).toBe(squat.id); // the choice made at start applies
    expect(legs.exercises[0].alternatives.map((a: { id: string }) => a.id)).toEqual([squat.id]);
    const chosen = await http
      .post('/api/me/workouts')
      .set(user)
      .send({
        clientId: randomUUID(),
        performedOn: localDate,
        userProgramId: legs.userProgram.id,
        sessionId: legs.sessionId,
        readiness: 'green',
        exercises: [
          {
            sessionExerciseId: legs.exercises[0].sessionExerciseId,
            exerciseId: squat.id,
            sets: [{ load: 60, reps: 10 }],
          },
        ],
      })
      .expect(201);
    expect(chosen.body.results[0].exerciseId).toBe(squat.id);

    // Next week starts at A again. A is done and then removed by the author: the week is what the
    // template has now — B and legs, both to do, B first (task 015: no position to wrap).
    const nextA = (await http.get('/api/me/today').set(user).expect(200)).body;
    expect(nextA.sessionKey).toBe('A');
    await log(nextA);
    const withoutA = toInput(saved);
    withoutA.sessions.shift();
    await http.put(`/api/admin/programs/${programId}`).set(admin).send(withoutA).expect(200);
    const afterRemoval = (await http.get('/api/me/today').set(user).expect(200)).body;
    expect(afterRemoval.sessionKey).toBe('B');
    expect(afterRemoval.week.items.map((i: { status: string }) => i.status)).toEqual([
      'todo',
      'todo',
    ]);
    await log(afterRemoval);

    // Can't delete what is in use.
    const inUse = await http.delete(`/api/admin/exercises/${press.id}`).set(admin).expect(409);
    expect(inUse.body.message).toBe('exercise_in_use');
    expect(inUse.body.details.programs.map((p: { name: string }) => p.name)).toEqual([name]);
    const running = await http.delete(`/api/admin/programs/${programId}`).set(admin).expect(409);
    expect(running.body).toMatchObject({
      message: 'program_in_use',
      details: { activeUsers: 1, users: 1 },
    });
  });

  it('keeps a progression method per variant (task 009)', async () => {
    const lift = await createExercise(exercise('method'));
    const body = {
      slug: `e2e-method-${run}`,
      tier: 'author',
      sport: 'test',
      variants: ['strength', 'volume'],
      weeksPerBlock: 1,
      blocks: 1,
      translations: [{ locale: 'ru', name: 'Метод', description: null }],
      sessions: [
        session('A', [
          {
            ...slot(lift.id, straight(3, 5)),
            rules: { strength: straight(3, 5), volume: straight(5, 10) },
          },
        ]),
      ],
    };
    // Without a progression every variant gets none.
    const created1 = await http.post('/api/admin/programs').set(admin).send(body).expect(201);
    created.programs.push(created1.body.id);
    expect(created1.body.progression).toEqual({
      strength: { type: 'none' },
      volume: { type: 'none' },
    });

    const url = `/api/admin/programs/${created1.body.id}`;
    const wave = { type: 'waveReview', increments: [2.5, 5] };
    const saved = await http
      .put(url)
      .set(admin)
      .send({ ...body, progression: { strength: wave, volume: { type: 'none' } } })
      .expect(200);
    expect(saved.body.progression.strength).toEqual(wave);
    // The public detail shows it too.
    const detail = await http.get(`/api/programs/${created1.body.id}`).set(admin).expect(200);
    expect(detail.body.progression.strength).toEqual(wave);

    // Saved again without one (the old editor): the methods stay; a removed variant's goes.
    const kept = await http
      .put(url)
      .set(admin)
      .send({
        ...body,
        variants: ['strength'],
        sessions: [session('A', [slot(lift.id, straight(3, 5))])],
      })
      .expect(200);
    expect(kept.body.progression).toEqual({ strength: wave });

    const bad = await http
      .put(url)
      .set(admin)
      .send({
        ...body,
        progression: {
          strength: { type: 'waveReview', increments: [3] },
          volume: { type: 'none' },
        },
      })
      .expect(400);
    expect(bad.body.message).toBe('invalid_program');
    expect(bad.body.details).toContainEqual({
      path: 'progression.strength.increments.0',
      code: 'not_a_multiple',
    });
    const missing = await http
      .put(url)
      .set(admin)
      .send({ ...body, progression: { strength: wave } })
      .expect(400);
    expect(missing.body.details).toContainEqual({
      path: 'progression.volume',
      code: 'missing_method',
    });
  });

  it('deletes what nobody uses', async () => {
    const spare = await createExercise(exercise('spare'));
    const p = await http
      .post('/api/admin/programs')
      .set(admin)
      .send({
        slug: `e2e-spare-${run}`,
        tier: 'author',
        sport: 'test',
        variants: ['strength'],
        weeksPerBlock: 1,
        blocks: 1,
        translations: [{ locale: 'ru', name: 'Запасная', description: null }],
        sessions: [session('A', [slot(spare.id, straight(3, 5))])],
      })
      .expect(201);
    created.programs.push(p.body.id);
    await http.delete(`/api/admin/exercises/${spare.id}`).set(admin).expect(409);
    await http.delete(`/api/admin/programs/${p.body.id}`).set(admin).expect(204);
    await http.get(`/api/admin/programs/${p.body.id}`).set(admin).expect(404);
    await http.delete(`/api/admin/exercises/${spare.id}`).set(admin).expect(204);
  });

  it('two tabs, one record: the second save is refused with 409 changed_meanwhile (task 063)', async () => {
    const row = await createExercise(exercise('twin'));
    const opened = (await http.get('/api/admin/exercises').set(admin)).body.find(
      (e: { id: string }) => e.id === row.id,
    ) as { updatedAt: string; translations: { locale: string; name: string }[] };
    const { id: _id, ...input } = { ...exercise('twin'), id: row.id };
    const edit = (name: string, expectedUpdatedAt: string | undefined) =>
      http
        .put(`/api/admin/exercises/${row.id}`)
        .set(admin)
        .send({
          ...input,
          slug: undefined,
          translations: [{ locale: 'ru', name, technique: null }],
          ...(expectedUpdatedAt && { expectedUpdatedAt }),
        });
    const first = await edit('Первая правка', opened.updatedAt).expect(200);
    expect(first.body.updatedAt).not.toBe(opened.updatedAt);
    const late = await edit('Вторая, со старой формы', opened.updatedAt).expect(409);
    expect(late.body.message).toBe('changed_meanwhile');
    const now = (await http.get('/api/admin/exercises').set(admin)).body.find(
      (e: { id: string }) => e.id === row.id,
    ) as { translations: { name: string }[] };
    expect(now.translations[0].name).toBe('Первая правка');
    // The new version opened: it goes through; no date at all is no check.
    await edit('Третья', first.body.updatedAt).expect(200);
    await edit('Четвёртая, без проверки', undefined).expect(200);
  });

  it('the same for a programme: its own updatedAt moves with every save', async () => {
    const lift = await createExercise(exercise('twin-lift'));
    const body = {
      slug: `e2e-twin-${run}`,
      tier: 'author',
      sport: 'test',
      variants: ['strength'],
      weeksPerBlock: 1,
      blocks: 1,
      translations: [{ locale: 'ru', name: 'Двойная', description: null }],
      sessions: [session('A', [slot(lift.id, straight(3, 5))])],
    };
    const made = await http.post('/api/admin/programs').set(admin).send(body).expect(201);
    created.programs.push(made.body.id);
    const opened = made.body.updatedAt as string;
    expect(typeof opened).toBe('string');
    const put = (name: string, expectedUpdatedAt: string) =>
      http
        .put(`/api/admin/programs/${made.body.id}`)
        .set(admin)
        .send({
          ...body,
          translations: [{ locale: 'ru', name, description: null }],
          expectedUpdatedAt,
        });
    const first = await put('Первая', opened).expect(200);
    expect(first.body.updatedAt).not.toBe(opened);
    const late = await put('Вторая', opened).expect(409);
    expect(late.body.message).toBe('changed_meanwhile');
    const kept = await http.get(`/api/admin/programs/${made.body.id}`).set(admin).expect(200);
    expect(kept.body.translations[0].name).toBe('Первая');
  });

  it('«жим лежа» finds «Жим лёжа»: ё is е in the search (task 063)', async () => {
    const word = `лёжа${run.replace(/[^a-z0-9]/g, '')}`.replace(/[0-9]/g, '');
    const row = await createExercise(
      exercise('bench-yo', {
        translations: [{ locale: 'ru', name: `Жим ${word}`, technique: null }],
      }),
    );
    const found = await http
      .get('/api/exercises')
      .query({ query: `жим ${word.replace('ё', 'е')}` })
      .set(user)
      .expect(200);
    expect(found.body.items.map((e: { id: string }) => e.id)).toContain(row.id);
  });
});
