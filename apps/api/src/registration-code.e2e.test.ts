/**
 * End-to-end (task 059): REGISTRATION_CODE closes registration to those without the code; sign-in
 * stays as it was. Needs a migrated database (DATABASE_URL); skipped otherwise.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { createApp } from './app.js';
import { loadConfig } from './shared/config/config.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const CODE = 'let-me-in-059';
const user = (tag: string) => ({
  email: `e2e-invite-${tag}-${String(Date.now())}@example.com`,
  password: 'password123',
  displayName: 'Invite',
});
const invite = { message: 'invite_required', error: 'Forbidden', statusCode: 403 };

describe.skipIf(!hasDb)('registration by code (task 059)', () => {
  let open: INestApplication;
  let closed: INestApplication;
  let openHttp: ReturnType<typeof request>;
  let closedHttp: ReturnType<typeof request>;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    open = await createApp({ ...loadConfig(), registrationCode: '' });
    closed = await createApp({ ...loadConfig(), registrationCode: CODE });
    await Promise.all([open.init(), closed.init()]);
    openHttp = request(open.getHttpServer());
    closedHttp = request(closed.getHttpServer());
  });

  afterAll(async () => {
    await Promise.all([open?.close(), closed?.close()]);
  });

  it('no REGISTRATION_CODE: no code asked, registration as before', async () => {
    await openHttp.get('/api/auth/registration').expect(200, { codeRequired: false });
    await openHttp.post('/api/auth/register').send(user('open')).expect(201);
  });

  it('with the code set: none, empty or wrong → 403 invite_required; the right one registers', async () => {
    await closedHttp.get('/api/auth/registration').expect(200, { codeRequired: true });
    const body = user('closed');
    await closedHttp.post('/api/auth/register').send(body).expect(403, invite);
    await closedHttp
      .post('/api/auth/register')
      .send({ ...body, inviteCode: '' })
      .expect(403, invite);
    await closedHttp
      .post('/api/auth/register')
      .send({ ...body, inviteCode: `${CODE}x` })
      .expect(403, invite);
    await closedHttp
      .post('/api/auth/register')
      .send({ ...body, inviteCode: CODE })
      .expect(201);
  });

  it('without the code a taken e-mail is still 403, not 409; sign-in needs no code', async () => {
    const body = user('taken');
    await openHttp.post('/api/auth/register').send(body).expect(201);
    await closedHttp.post('/api/auth/register').send(body).expect(403, invite);
    await closedHttp
      .post('/api/auth/login')
      .send({ email: body.email, password: body.password })
      .expect(200);
  });
});
