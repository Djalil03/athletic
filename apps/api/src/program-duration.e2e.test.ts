/**
 * End-to-end (task 062): the length on a programme's card and the length of the day's plan come
 * from one function (core estimateDuration). Users are removed in afterAll. Needs a migrated +
 * seeded database (DATABASE_URL); skipped otherwise.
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

describe.skipIf(!hasDb)('programme length (task 062)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  const created: string[] = [];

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

  it('the card, the detail and the first day of the plan agree to within 5 minutes', async () => {
    const reg = await http
      .post('/api/auth/register')
      .set('X-Forwarded-For', '10.62.0.1')
      .send({
        email: `e2e-len-${run}@example.com`,
        password: 'password123',
        displayName: 'Длина',
      })
      .expect(201);
    created.push(reg.body.user.id);
    const auth = { authorization: `Bearer ${reg.body.accessToken}` };

    const list = (await http.get('/api/programs').set(auth).expect(200)).body as {
      id: string;
      slug: string;
      sessionMinutes: number | null;
      sessionsPerWeek: number;
    }[];
    const card = list.find((p) => p.slug === 'streetlifting');
    expect(card?.sessionMinutes).toBeGreaterThan(0);
    expect(card!.sessionMinutes! % 5).toBe(0);

    const detail = (await http.get(`/api/programs/${card!.id}`).set(auth).expect(200)).body;
    expect(detail.sessionMinutes).toBe(card!.sessionMinutes);

    await http
      .post('/api/me/programs')
      .set(auth)
      .send({
        programId: card!.id,
        variant: detail.variants[0],
        startedOn: new Date().toISOString().slice(0, 10),
        bodyweightKg: 80,
        oneRepMaxes: [],
      });
    const today = (await http.get('/api/me/today').set(auth).expect(200)).body;
    expect(Math.abs(today.durationMinutes - card!.sessionMinutes!)).toBeLessThanOrEqual(5);
  });
});
