/**
 * End-to-end (task 060): failed sign-ins and wrong invite codes are counted in the database.
 * Every test has addresses of its own (X-Forwarded-For, trusted from the loopback). Needs a
 * migrated database (DATABASE_URL); skipped otherwise.
 */
import { randomInt } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { PASSWORD_HASHER, type PasswordHasher } from './modules/identity/domain/ports.js';
import { loadConfig } from './shared/config/config.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { authAttempts, users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = randomInt(2 ** 31).toString(36);
const PASSWORD = 'password123';
const CODE = 'let-me-in-060';

/** A private address nobody else's test uses: the same run does not count against the next. */
const ips: string[] = [];
const ipOf = () => {
  const ip = `10.${String(randomInt(256))}.${String(randomInt(256))}.${String(randomInt(1, 255))}`;
  ips.push(ip);
  return ip;
};

describe.skipIf(!hasDb)('limits on attempts (task 060)', () => {
  let app: INestApplication;
  let closed: INestApplication;
  let http: ReturnType<typeof request>;
  let closedHttp: ReturnType<typeof request>;
  const created: string[] = [];

  const email = (tag: string) => `e2e-throttle-${tag}-${run}@example.com`;
  const signIn = (address: string, password: string, ip: string) =>
    http.post('/api/auth/login').set('x-forwarded-for', ip).send({ email: address, password });
  const register = async (tag: string) => {
    const res = await http
      .post('/api/auth/register')
      .set('x-forwarded-for', ipOf())
      .send({ email: email(tag), password: PASSWORD, displayName: tag })
      .expect(201);
    created.push((res.body as { user: { id: string } }).user.id);
    return email(tag);
  };

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp({ ...loadConfig(), registrationCode: '' });
    closed = await createApp({ ...loadConfig(), registrationCode: CODE });
    await Promise.all([app.init(), closed.init()]);
    // Dozens of requests on one server make supertest add listeners to it: not a leak.
    app.getHttpServer().setMaxListeners(0);
    closed.getHttpServer().setMaxListeners(0);
    http = request(app.getHttpServer());
    closedHttp = request(closed.getHttpServer());
  });

  afterAll(async () => {
    const db = app.get<Db>(DB);
    if (created.length > 0) await db.delete(users).where(inArray(users.id, created));
    if (ips.length > 0) await db.delete(authAttempts).where(inArray(authAttempts.ip, ips));
    await Promise.all([app?.close(), closed?.close()]);
  });

  it('the 6th failure of one address from one IP → 429 with Retry-After; another IP passes', async () => {
    const address = await register('pair');
    const ip = ipOf();
    for (let i = 0; i < 5; i++)
      await signIn(address, 'wrong-password', ip).expect(401, {
        message: 'invalid_credentials',
        error: 'Unauthorized',
        statusCode: 401,
      });

    const blocked = await signIn(address, 'wrong-password', ip).expect(429);
    expect(blocked.body).toMatchObject({
      message: 'too_many_attempts',
      statusCode: 429,
      details: { retryAfterSeconds: expect.any(Number) },
    });
    const wait = Number(blocked.headers['retry-after']);
    expect(wait).toBeGreaterThan(14 * 60);
    expect(wait).toBeLessThanOrEqual(15 * 60);
    expect(blocked.body.details.retryAfterSeconds).toBe(wait);

    // The right password does not open it for this IP, but it opens for the owner elsewhere…
    await signIn(address, PASSWORD, ip).expect(429);
    await signIn(address, PASSWORD, ipOf()).expect(200);
    // …and another address from the blocked IP is not blocked: only the pair is.
    await signIn(await register('pair-other'), PASSWORD, ip).expect(200);
  });

  it('a right password resets the pair: four failures, a success, four more — still open', async () => {
    const address = await register('reset');
    const ip = ipOf();
    for (let i = 0; i < 4; i++) await signIn(address, 'wrong-password', ip).expect(401);
    await signIn(address, PASSWORD, ip).expect(200);
    for (let i = 0; i < 4; i++) await signIn(address, 'wrong-password', ip).expect(401);
    await signIn(address, PASSWORD, ip).expect(200);
  });

  it('parallel guesses cannot slip past: 12 at once → exactly 5 are answered', async () => {
    const address = await register('burst');
    const ip = ipOf();
    const answers = await Promise.all(
      Array.from({ length: 12 }, () => signIn(address, 'wrong-password', ip)),
    );
    const by = (status: number) => answers.filter((a) => a.status === status).length;
    expect([by(401), by(429)]).toEqual([5, 7]);
  });

  it('an address nobody has: the same answer, the same work, the same limit', async () => {
    const hasher = app.get<PasswordHasher>(PASSWORD_HASHER);
    const verify = vi.spyOn(hasher, 'verify');
    try {
      const ip = ipOf();
      const unknown = await signIn(email('nobody'), 'wrong-password', ip).expect(401);
      const known = await signIn(await register('somebody'), 'wrong-password', ip).expect(401);
      expect(unknown.body).toEqual(known.body);
      // A password is hashed and compared for the unknown address too: the time is the same.
      expect(verify).toHaveBeenCalledTimes(2);

      for (let i = 0; i < 4; i++) await signIn(email('nobody'), 'wrong-password', ip).expect(401);
      await signIn(email('nobody'), 'wrong-password', ip).expect(429);
    } finally {
      verify.mockRestore();
    }
  });

  it('50 failures from one IP over many addresses → the next one is 429, whoever it is', async () => {
    const ip = ipOf();
    const address = await register('crowd');
    // Five attempts each for ten addresses would be pairs at their limit; use fifty addresses.
    for (let i = 0; i < 50; i++) await signIn(email(`crowd-${String(i)}`), 'x', ip).expect(401);
    await signIn(email('crowd-new'), 'x', ip).expect(429);
    await signIn(address, PASSWORD, ip).expect(429);
    await signIn(address, PASSWORD, ipOf()).expect(200);
  });

  it('a wrong invite code: 50 from one IP, then 429 — the right code from it too', async () => {
    const ip = ipOf();
    const body = (tag: string, inviteCode?: string) => ({
      email: email(`invite-${tag}`),
      password: PASSWORD,
      displayName: 'Invite',
      ...(inviteCode !== undefined && { inviteCode }),
    });
    const post = (data: object, from: string) =>
      closedHttp.post('/api/auth/register').set('x-forwarded-for', from).send(data);

    for (let i = 0; i < 50; i++) await post(body(String(i), `wrong-${String(i)}`), ip).expect(403);
    const blocked = await post(body('after', CODE), ip).expect(429);
    expect(blocked.body.message).toBe('too_many_attempts');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);

    const res = await post(body('elsewhere', CODE), ipOf()).expect(201);
    created.push((res.body as { user: { id: string } }).user.id);
    // Without a REGISTRATION_CODE no code is asked, so none is counted.
    await http
      .post('/api/auth/register')
      .set('x-forwarded-for', ip)
      .send(body('open'))
      .expect(201)
      .then((r) => created.push((r.body as { user: { id: string } }).user.id));
  });
});
