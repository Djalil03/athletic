/**
 * End-to-end: the nutrition profile and the daily targets (task 039, SPEC nutrition 4 and 8) — no
 * weight, a weight and a new one, one's own targets and the reminder, the questionnaire checked.
 * Users are removed in afterAll. Needs a migrated database (DATABASE_URL); skipped otherwise.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
const today = new Date().toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
/** 30 years old today. */
const birthDate = `${String(Number(today.slice(0, 4)) - 30)}-01-01`;

describe.skipIf(!hasDb)('nutrition profile and targets', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  const created: string[] = [];

  const register = async (name: string) => {
    const reg = await http
      .post('/api/auth/register')
      .send({ email: `e2e-${name}-${run}@example.com`, password: 'password123', displayName: name })
      .expect(201);
    created.push(reg.body.user.id);
    return { authorization: `Bearer ${reg.body.accessToken}` };
  };
  const profile = {
    sex: 'male',
    birthDate,
    heightCm: 180,
    activity: 'moderate',
    goal: 'bulk',
    customTargets: null,
  };

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
  });

  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    await app?.close();
  });

  it('no profile: null and 409; no weight: 409 weight_required', async () => {
    const auth = await register('nutri-none');
    expect((await http.get('/api/me/nutrition/profile').set(auth).expect(200)).text).toBe('');
    const noProfile = await http.get('/api/me/nutrition/targets').set(auth).expect(409);
    expect(noProfile.body.message).toBe('profile_required');
    await http.put('/api/me/nutrition/profile').set(auth).send(profile).expect(200);
    const noWeight = await http.get('/api/me/nutrition/targets').set(auth).expect(409);
    expect(noWeight.body.message).toBe('weight_required');
  });

  it('80 kg → 3030 kcal, protein 160 g; a new weight recalculates them', async () => {
    const auth = await register('nutri-weight');
    await http.put('/api/me/nutrition/profile').set(auth).send(profile).expect(200);
    await http
      .post('/api/me/body-metrics')
      .set(auth)
      .send({ weightKg: 80, measuredOn: daysAgo(1) })
      .expect(204);
    const first = await http.get('/api/me/nutrition/targets').set(auth).expect(200);
    expect(first.body).toEqual({
      kcal: 3030,
      protein: 160,
      fat: 72,
      carbs: 436,
      date: today,
      source: 'calculated',
      basedOnWeight: { weightKg: 80, measuredOn: daysAgo(1) },
      weightChangedSinceCustom: false,
    });
    await http
      .post('/api/me/body-metrics')
      .set(auth)
      .send({ weightKg: 85, measuredOn: today })
      .expect(204);
    const after = await http.get('/api/me/nutrition/targets').set(auth).expect(200);
    expect(after.body).toMatchObject({ protein: 170, basedOnWeight: { weightKg: 85 } });
    expect(after.body.kcal).toBeGreaterThan(3030);
    // Yesterday: the weight on or before that day.
    const yesterday = await http
      .get(`/api/me/nutrition/targets?date=${daysAgo(1)}`)
      .set(auth)
      .expect(200);
    expect(yesterday.body).toMatchObject({ kcal: 3030, basedOnWeight: { weightKg: 80 } });
    // Cutting: −15 %.
    await http
      .put('/api/me/nutrition/profile')
      .set(auth)
      .send({ ...profile, goal: 'cut' })
      .expect(200);
    const cut = await http
      .get(`/api/me/nutrition/targets?date=${daysAgo(1)}`)
      .set(auth)
      .expect(200);
    expect(cut.body).toMatchObject({ kcal: 2350, protein: 160 });
  });

  it('one’s own targets: not recalculated; a new weight raises the reminder', async () => {
    const auth = await register('nutri-custom');
    await http
      .post('/api/me/body-metrics')
      .set(auth)
      .send({ weightKg: 80, measuredOn: daysAgo(1) })
      .expect(204);
    const own = { kcal: 2800, protein: 180, fat: 70, carbs: 320 };
    const saved = await http
      .put('/api/me/nutrition/profile')
      .set(auth)
      .send({ ...profile, customTargets: own })
      .expect(200);
    expect(saved.body.customTargets).toEqual(own);
    expect((await http.get('/api/me/nutrition/targets').set(auth).expect(200)).body).toMatchObject({
      ...own,
      source: 'custom',
      weightChangedSinceCustom: false,
    });
    await http
      .post('/api/me/body-metrics')
      .set(auth)
      .send({ weightKg: 82, measuredOn: today })
      .expect(204);
    expect((await http.get('/api/me/nutrition/targets').set(auth).expect(200)).body).toMatchObject({
      ...own,
      basedOnWeight: { weightKg: 82 },
      weightChangedSinceCustom: true,
    });
    // Saved again as they are: still the old weight, still the reminder; off — calculated again.
    await http
      .put('/api/me/nutrition/profile')
      .set(auth)
      .send({ ...profile, customTargets: own })
      .expect(200);
    expect(
      (await http.get('/api/me/nutrition/targets').set(auth).expect(200)).body
        .weightChangedSinceCustom,
    ).toBe(true);
    await http.put('/api/me/nutrition/profile').set(auth).send(profile).expect(200);
    expect((await http.get('/api/me/nutrition/targets').set(auth).expect(200)).body.source).toBe(
      'calculated',
    );
  });

  it('the questionnaire is checked: errors at the fields', async () => {
    const auth = await register('nutri-bad');
    const res = await http
      .put('/api/me/nutrition/profile')
      .set(auth)
      .send({
        sex: 'x',
        birthDate: `${today.slice(0, 4)}-01-01`,
        heightCm: 40,
        activity: 'veryHigh',
        goal: 'lose',
        customTargets: { kcal: 100, protein: 150, fat: -5, carbs: 200 },
      })
      .expect(400);
    expect(res.body.message).toBe('invalid_profile');
    expect(res.body.details).toEqual([
      { path: 'sex', code: 'invalid' },
      { path: 'birthDate', code: 'out_of_range' },
      { path: 'heightCm', code: 'out_of_range' },
      { path: 'activity', code: 'invalid' },
      { path: 'goal', code: 'invalid' },
      { path: 'customTargets.kcal', code: 'out_of_range' },
      { path: 'customTargets.fat', code: 'out_of_range' },
    ]);
  });
});
