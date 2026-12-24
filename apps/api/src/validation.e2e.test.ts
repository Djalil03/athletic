/**
 * End-to-end (task 062): a failed body is answered with the fields and their rules — no English
 * sentences — and names are trimmed. Users are removed in afterAll. Needs a migrated + seeded
 * database (DATABASE_URL); skipped otherwise.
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

describe.skipIf(!hasDb)('validation answers (task 062)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  const created: string[] = [];
  const ip = () =>
    `10.${String(Math.floor(Math.random() * 250))}.${String(Math.floor(Math.random() * 250))}.7`;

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

  const register = (displayName: string, tag: string) =>
    http
      .post('/api/auth/register')
      .set('X-Forwarded-For', ip())
      .send({ email: `e2e-valid-${tag}-${run}@example.com`, password: 'password123', displayName });

  it('a body weight of 10 kg: the field, the rule and both bounds', async () => {
    const reg = await register('Валидация', 'bw').expect(201);
    created.push(reg.body.user.id);
    const res = await http
      .post('/api/me/programs')
      .set({ authorization: `Bearer ${reg.body.accessToken}` })
      .send({
        programId: randomUUID(),
        variant: 'strength',
        startedOn: new Date().toISOString().slice(0, 10),
        bodyweightKg: 10,
      })
      .expect(400);
    expect(res.body.message).toBe('validation_failed');
    expect(res.body.fields).toContainEqual({
      field: 'bodyweightKg',
      rule: 'min',
      min: 20,
      max: 300,
    });
    expect(JSON.stringify(res.body)).not.toMatch(/must be|should not/);
  });

  it('nested fields come with their path', async () => {
    const reg = await register('Вложенное', 'nested').expect(201);
    created.push(reg.body.user.id);
    const res = await http
      .post('/api/me/programs')
      .set({ authorization: `Bearer ${reg.body.accessToken}` })
      .send({
        programId: randomUUID(),
        variant: 'strength',
        startedOn: new Date().toISOString().slice(0, 10),
        oneRepMaxes: [{ exerciseId: 'not-a-uuid', set: { load: 80, reps: 5 } }],
      })
      .expect(400);
    expect(
      res.body.fields.some((f: { field: string }) => f.field.startsWith('oneRepMaxes.0')),
    ).toBe(true);
  });

  it('a name of spaces is refused, a name with spaces at the edges is kept trimmed', async () => {
    const blank = await register('   ', 'blank').expect(400);
    expect(blank.body.message).toBe('validation_failed');
    expect(blank.body.fields).toContainEqual({
      field: 'displayName',
      rule: 'minLength',
      min: 1,
      max: 60,
    });
    const ok = await register('  Аня  ', 'trim').expect(201);
    created.push(ok.body.user.id);
    expect(ok.body.user.displayName).toBe('Аня');

    const auth = { authorization: `Bearer ${ok.body.accessToken}` };
    const patch = await http.patch('/api/me').set(auth).send({ displayName: '   ' }).expect(400);
    expect(patch.body.fields).toContainEqual(expect.objectContaining({ field: 'displayName' }));
    const renamed = await http
      .patch('/api/me')
      .set(auth)
      .send({ displayName: ' Боря ' })
      .expect(200);
    expect(renamed.body.displayName).toBe('Боря');
  });
});
