/**
 * End-to-end: admin routes are closed to anonymous users and to the `user` role.
 * Needs a migrated database (DATABASE_URL); skipped otherwise.
 */
import type { INestApplication } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { createApp } from './app.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)('admin role', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /api/admin/ping: 401 anonymous, 403 user, 200 admin', async () => {
    await http.get('/api/admin/ping').expect(401);

    const email = `e2e-admin-${Date.now()}@example.com`;
    const reg = await http
      .post('/api/auth/register')
      .send({ email, password: 'password123', displayName: 'Admin' })
      .expect(201);
    await http
      .get('/api/admin/ping')
      .set({ authorization: `Bearer ${reg.body.accessToken}` })
      .expect(403);

    // The role lives in the access token: promote, then sign in again for a fresh one.
    await app
      .get<Db>(DB)
      .update(users)
      .set({ role: 'admin' })
      .where(eq(users.id, reg.body.user.id));
    const login = await http
      .post('/api/auth/login')
      .send({ email, password: 'password123' })
      .expect(200);
    await http
      .get('/api/admin/ping')
      .set({ authorization: `Bearer ${login.body.accessToken}` })
      .expect(200, { ok: true });
  });
});
