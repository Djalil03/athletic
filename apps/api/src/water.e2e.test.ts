/**
 * End-to-end: water by glasses (task 052, SPEC app-v2 N8) — the goal by body weight, one's own
 * goal from the profile, none without a weight; one value a day, written idempotently. The users
 * are removed in afterAll. Needs a migrated database (DATABASE_URL); skipped otherwise.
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
const localDate = new Date().toISOString().slice(0, 10);

describe.skipIf(!hasDb)('water', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const created: string[] = [];

  const register = async (name: string) => {
    const reg = await http
      .post('/api/auth/register')
      .send({ email: `e2e-${name}-${run}@example.com`, password: 'password123', displayName: name })
      .expect(201);
    created.push(reg.body.user.id);
    return { authorization: `Bearer ${reg.body.accessToken}` };
  };

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    if (created.length) await app.get<Db>(DB).delete(users).where(inArray(users.id, created));
    await app?.close();
  });

  it('80 kg → 2 750 ml; one’s own 3 l → 3 000; back to the weight with null', async () => {
    const auth = await register('water-80');
    await http
      .post('/api/me/body-metrics')
      .set(auth)
      .send({ measuredOn: localDate, weightKg: 80 })
      .expect(204);
    const day = await http.get(`/api/me/water/${localDate}`).set(auth).expect(200);
    expect(day.body).toEqual({ date: localDate, glasses: 0, glassMl: 250, goalMl: 2750 });

    await http.patch('/api/me').set(auth).send({ waterGoalMl: 3000 }).expect(200);
    expect((await http.get(`/api/me/water/${localDate}`).set(auth)).body.goalMl).toBe(3000);
    const me = await http.patch('/api/me').set(auth).send({ waterGoalMl: null }).expect(200);
    expect(me.body.waterGoalMl).toBeNull();
    expect((await http.get(`/api/me/water/${localDate}`).set(auth)).body.goalMl).toBe(2750);
  });

  it('no weight → 2 500 ml', async () => {
    const auth = await register('water-none');
    expect((await http.get(`/api/me/water/${localDate}`).set(auth).expect(200)).body.goalMl).toBe(
      2500,
    );
  });

  it('one value a day: the same PUT twice is one row; out of range — 400', async () => {
    const auth = await register('water-put');
    for (let i = 0; i < 2; i++) {
      const put = await http
        .put(`/api/me/water/${localDate}`)
        .set(auth)
        .send({ glasses: 5 })
        .expect(200);
      expect(put.body.glasses).toBe(5);
    }
    await http.put(`/api/me/water/${localDate}`).set(auth).send({ glasses: 3 }).expect(200);
    expect((await http.get(`/api/me/water/${localDate}`).set(auth)).body.glasses).toBe(3);

    await http.put(`/api/me/water/${localDate}`).set(auth).send({ glasses: 21 }).expect(400);
    await http.patch('/api/me').set(auth).send({ waterGoalMl: 100 }).expect(400);
    const far = await http.get('/api/me/water/2099-01-01').set(auth).expect(400);
    expect(JSON.stringify(far.body)).toContain('date_out_of_range');
  });
});
