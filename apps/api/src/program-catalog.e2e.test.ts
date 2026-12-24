/**
 * End-to-end: the programme catalogue (task 033) — drafts only the admin sees, «Опубликовать» /
 * «Снять», filters, the catalogue fields kept by an editor that leaves them out, and the pick by
 * three answers. The users and the test programmes are removed in afterAll. Needs a migrated +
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

type Auth = { authorization: string };
interface Summary {
  id: string;
  slug: string;
  goal: string | null;
  level: string | null;
  daysPerWeek: number[];
  sessionMinutes: number | null;
  equipment: string[];
  fitsIf: string | null;
  published: boolean;
}

describe.skipIf(!hasDb)('the programme catalogue', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  let ex: Record<string, string>;
  let admin: Auth;
  let user: Auth;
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

  const draft = (slug: string, meta: Record<string, unknown>) => ({
    slug: `e2e-catalog-${slug}-${run}`,
    tier: 'base',
    sport: 'fitness',
    variants: ['mass'],
    weeksPerBlock: 4,
    blocks: 1,
    progression: { mass: { type: 'double' } },
    translations: [
      {
        locale: 'ru',
        name: `Каталог ${slug}`,
        description: null,
        fitsIf: 'есть штанга и три вечера в неделю',
      },
    ],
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
            rules: { mass: { type: 'double', sets: 3, repsMin: 8, repsMax: 12 } },
            modifiers: null,
          },
        ],
      },
    ],
    ...meta,
  });
  const create = async (slug: string, meta: Record<string, unknown>) => {
    const res = await http
      .post('/api/admin/programs')
      .set(admin)
      .send(draft(slug, meta))
      .expect(201);
    createdPrograms.push(res.body.id);
    return res.body as Summary & { id: string };
  };
  const list = async (auth: Auth, query = '') =>
    (await http.get(`/api/programs${query}`).set(auth).expect(200)).body as Summary[];
  const publish = (id: string, published: boolean) =>
    http.put(`/api/admin/programs/${id}/published`).set(admin).send({ published });

  const fullbody = {
    goal: 'mass',
    level: 'novice',
    daysPerWeek: [3],
    sessionMinutes: 60,
    equipment: ['barbell', 'bench'],
  };

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
    ex = await exerciseIds(app);
    user = (await register('catalog-user')).auth;
    const a = await register('catalog-admin');
    await db.update(users).set({ role: 'admin' }).where(eq(users.id, a.id));
    const login = await http
      .post('/api/auth/login')
      .send({ email: `e2e-catalog-admin-${run}@example.com`, password: 'password123' })
      .expect(200);
    admin = { authorization: `Bearer ${login.body.accessToken}` };
  });

  afterAll(async () => {
    // Users first: their programme rows point at the programmes.
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    if (createdPrograms.length)
      await db.delete(programs).where(inArray(programs.id, createdPrograms));
    await app?.close();
  });

  it('taken out of the catalogue, a programme still opens for whoever runs it; for the rest 404 (046)', async () => {
    const p = await create('taken-back', fullbody);
    await publish(p.id, true).expect(200);
    const runner = (await register('catalog-runner')).auth;
    await http
      .post('/api/me/programs')
      .set(runner)
      .send({ programId: p.id, variant: 'mass', startedOn: localDate, oneRepMaxes: [] })
      .expect(201);
    await publish(p.id, false).expect(200);

    await http.get(`/api/programs/${p.id}`).set(runner).expect(200);
    await http.get(`/api/programs/${p.slug}`).set(runner).expect(200);
    await http.get(`/api/programs/${p.id}`).set(user).expect(404);
    // Not back in their catalogue either.
    expect((await list(runner)).map((x) => x.id)).not.toContain(p.id);
  });

  it('a draft is the admin’s only; published, it is everyone’s; taken back, a draft again', async () => {
    const p = await create('draft', fullbody);
    expect(p).toMatchObject({ ...fullbody, published: false });
    expect((await list(user)).map((x) => x.id)).not.toContain(p.id);
    expect((await list(admin)).find((x) => x.id === p.id)).toMatchObject({
      published: false,
      fitsIf: 'есть штанга и три вечера в неделю',
    });
    await http.get(`/api/programs/${p.id}`).set(user).expect(404);
    await http.get(`/api/programs/${p.id}`).set(admin).expect(200);

    expect((await publish(p.id, true).expect(200)).body.published).toBe(true);
    // The card's length is worked out from the slots (task 062), not the author's figure.
    const { sessionMinutes: _author, ...catalogFields } = fullbody;
    const card = (await list(user)).find((x) => x.id === p.id);
    expect(card).toMatchObject({ ...catalogFields, published: true });
    expect(card?.sessionMinutes).toBeGreaterThan(0);
    expect(card!.sessionMinutes! % 5).toBe(0);
    await http.get(`/api/programs/${p.id}`).set(user).expect(200);

    await publish(p.id, false).expect(200);
    expect((await list(user)).map((x) => x.id)).not.toContain(p.id);
  });

  it('publishing needs a goal, a level and the days', async () => {
    const p = await create('bare', {});
    expect(p).toMatchObject({ goal: null, level: null, daysPerWeek: [], equipment: [] });
    const res = await publish(p.id, true).expect(400);
    expect(res.body.details).toEqual([
      { path: 'goal', code: 'required' },
      { path: 'level', code: 'required' },
      { path: 'daysPerWeek', code: 'required' },
    ]);
    const wrong = await http
      .post('/api/admin/programs')
      .set(admin)
      .send(draft('wrong', { goal: 'fun', daysPerWeek: [3, 9], equipment: ['spaceship'] }))
      .expect(400);
    expect(wrong.body.details).toEqual(
      expect.arrayContaining([
        { path: 'goal', code: 'invalid' },
        { path: 'daysPerWeek.1', code: 'out_of_range' },
        { path: 'equipment.0', code: 'invalid' },
      ]),
    );
  });

  it('an editor that leaves the catalogue fields out keeps them', async () => {
    const p = await create('kept', fullbody);
    // The same programme without any catalogue field, as an older editor sends it.
    const rest = draft('kept', {});
    const saved = await http.put(`/api/admin/programs/${p.id}`).set(admin).send(rest).expect(200);
    expect(saved.body).toMatchObject(fullbody);
    const changed = await http
      .put(`/api/admin/programs/${p.id}`)
      .set(admin)
      .send({ ...rest, daysPerWeek: [3, 4], sessionMinutes: null })
      .expect(200);
    expect(changed.body).toMatchObject({ daysPerWeek: [3, 4], sessionMinutes: null, goal: 'mass' });
  });

  it('filters by goal, level and days', async () => {
    const p = await create('filters', fullbody);
    await publish(p.id, true).expect(200);
    const ids = async (q: string) => (await list(user, q)).map((x) => x.id);
    expect(await ids('?goal=mass&days=3&level=novice')).toContain(p.id);
    expect(await ids('?goal=strength')).not.toContain(p.id);
    expect(await ids('?days=4')).not.toContain(p.id);
    const street = await list(user, '?goal=sport');
    expect(street.find((x) => x.slug === 'streetlifting')).toMatchObject({
      level: 'intermediate',
      daysPerWeek: [5],
      published: true,
    });
    expect(street.find((x) => x.slug === 'streetlifting')?.sessionMinutes).toBeGreaterThan(0);
    await http.get('/api/programs?goal=fun').set(user).expect(400);
  });

  it('the pick: up to three, the first with its reason; wrong answers are refused', async () => {
    const p = await create('pick', fullbody);
    await publish(p.id, true).expect(200);
    const res = await http
      .post('/api/programs/recommend')
      .set(user)
      .send({ goal: 'mass', days: '3', experience: 'under1' })
      .expect(200);
    const picked = res.body as { program: Summary; reason: string | null }[];
    expect(picked.length).toBeGreaterThan(0);
    expect(picked.length).toBeLessThanOrEqual(3);
    expect(picked[0].reason).toBe('daysAndLevel');
    expect(picked.slice(1).every((r) => r.reason === null)).toBe(true);
    expect(picked.every((r) => r.program.goal === 'mass' && r.program.published)).toBe(true);
    expect(picked.map((r) => r.program.id)).toContain(p.id);

    const street = await http
      .post('/api/programs/recommend')
      .set(user)
      .send({ goal: 'sport', sport: 'streetlifting', days: '5-6', experience: '1to3' })
      .expect(200);
    expect(street.body[0]).toMatchObject({
      program: { slug: 'streetlifting' },
      reason: 'daysAndLevel',
    });

    for (const body of [
      { goal: 'mass', days: '7', experience: 'under1' },
      { goal: 'mass', days: '3' },
      { goal: 'fun', days: '3', experience: 'under1' },
    ]) {
      const bad = await http.post('/api/programs/recommend').set(user).send(body).expect(400);
      expect(bad.body.message).toBe('invalid_answers');
    }
  });
});
