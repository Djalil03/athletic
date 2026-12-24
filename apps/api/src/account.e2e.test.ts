/**
 * End-to-end (task 064): the password changed from the profile, a link for a new one from the
 * owner, the account deleted whole, the list of users and the roles. Every test has an address
 * of its own (X-Forwarded-For, trusted from the loopback), so the limits of 060 do not mix them.
 * Needs a migrated + seeded database (DATABASE_URL); skipped otherwise.
 */
import { randomInt, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { eq, inArray, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { LastAdminError } from './modules/identity/domain/errors.js';
import { DrizzleUserRepository } from './modules/identity/infrastructure/drizzle-user.repository.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import {
  aiCounters,
  authAttempts,
  passwordResetTokens,
  refreshTokens,
  users,
} from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = randomInt(2 ** 31).toString(36);
const PASSWORD = 'password123';
const ips: string[] = [];
const ipOf = () => {
  const ip = `10.${String(randomInt(256))}.${String(randomInt(256))}.${String(randomInt(1, 255))}`;
  ips.push(ip);
  return ip;
};

interface Session {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; role: string };
}

describe.skipIf(!hasDb)('account (task 064)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  const created: string[] = [];

  const email = (tag: string) => `e2e-account-${tag}-${run}@example.com`;
  const register = async (tag: string): Promise<Session> => {
    const res = await http
      .post('/api/auth/register')
      .set('x-forwarded-for', ipOf())
      .send({ email: email(tag), password: PASSWORD, displayName: tag })
      .expect(201);
    const session = res.body as Session;
    created.push(session.user.id);
    return session;
  };
  const login = (tag: string, password = PASSWORD, ip = ipOf()) =>
    http
      .post('/api/auth/login')
      .set('x-forwarded-for', ip)
      .send({ email: email(tag), password });
  const bearer = (s: Session) => ({ authorization: `Bearer ${s.accessToken}` });
  const makeAdmin = async (s: Session) => {
    await db.update(users).set({ role: 'admin' }).where(eq(users.id, s.user.id));
  };

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    app.getHttpServer().setMaxListeners(0);
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
  });

  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    if (ips.length) await db.delete(authAttempts).where(inArray(authAttempts.ip, ips));
    await app?.close();
  });

  it('change of password: the old one stops, the other device signs in again, this one goes on', async () => {
    const first = await register('change');
    const other = (await login('change').expect(200)).body as Session;
    const ip = ipOf();

    // Not the account's password: 400, not 401 (the session is fine), nothing changes.
    const wrong = await http
      .post('/api/me/password')
      .set(bearer(first))
      .set('x-forwarded-for', ip)
      .send({ currentPassword: 'not-it-at-all', newPassword: 'brand-new-pass' })
      .expect(400);
    expect(wrong.body.message).toBe('wrong_password');
    await login('change').expect(200);

    const changed = await http
      .post('/api/me/password')
      .set(bearer(first))
      .set('x-forwarded-for', ip)
      .send({ currentPassword: PASSWORD, newPassword: 'brand-new-pass' })
      .expect(200);
    await login('change', PASSWORD).expect(401);
    await login('change', 'brand-new-pass').expect(200);
    // The other device cannot renew; this one has a new pair.
    await http.post('/api/auth/refresh').send({ refreshToken: other.refreshToken }).expect(401);
    await http
      .post('/api/auth/refresh')
      .send({ refreshToken: (changed.body as Session).refreshToken })
      .expect(200);
    // A new password is not shorter than eight.
    await http
      .post('/api/me/password')
      .set(bearer(first))
      .send({ currentPassword: 'brand-new-pass', newPassword: 'short' })
      .expect(400);
  });

  it('the link: once, 24 hours, a new link takes the old one away, only its hash is kept', async () => {
    const owner = await register('owner');
    await makeAdmin(owner);
    const user = await register('forgot');
    const device = (await login('forgot').expect(200)).body as Session;
    const link = async () =>
      (
        await http
          .post(`/api/admin/users/${user.user.id}/password-link`)
          .set(bearer(owner))
          .expect(201)
      ).body as { token: string; expiresAt: string };
    const reset = (token: string, password: string, ip = ipOf()) =>
      http.post('/api/auth/reset').set('x-forwarded-for', ip).send({ token, password });

    const first = await link();
    const second = await link();
    const hours = (Date.parse(second.expiresAt) - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(23.9);
    expect(hours).toBeLessThanOrEqual(24);
    // The token is not stored: nothing in the table is the token, one row is left for the user.
    const rows = await db.query.passwordResetTokens.findMany({
      where: eq(passwordResetTokens.userId, user.user.id),
    });
    expect(rows).toHaveLength(1);
    expect(
      rows.some((r) => r.tokenHash === second.token || r.tokenHash.includes(second.token)),
    ).toBe(false);

    // The earlier link no longer works.
    const stale = await reset(first.token, 'after-the-link-1').expect(400);
    expect(stale.body.message).toBe('reset_link_invalid');
    await reset(second.token, 'short').expect(400);
    await reset(second.token, 'after-the-link-1').expect(204);
    // The second time: not valid. The new password works, the old one and the old session do not.
    expect((await reset(second.token, 'after-the-link-2').expect(400)).body.message).toBe(
      'reset_link_invalid',
    );
    await login('forgot', 'after-the-link-1').expect(200);
    await login('forgot', PASSWORD).expect(401);
    await http.post('/api/auth/refresh').send({ refreshToken: device.refreshToken }).expect(401);

    // Out of date: after the 24 hours.
    const third = await link();
    await db
      .update(passwordResetTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(passwordResetTokens.userId, user.user.id));
    await reset(third.token, 'after-the-link-3').expect(400);
    // An unknown token is as any other.
    await reset(randomUUID(), 'after-the-link-3').expect(400);
    // Only an administrator asks for a link; for nobody — 404.
    await http.post(`/api/admin/users/${user.user.id}/password-link`).set(bearer(user)).expect(403);
    await http
      .post(`/api/admin/users/${randomUUID()}/password-link`)
      .set(bearer(owner))
      .expect(404);
  });

  it('guessing links from one address is slowed: 429 after fifty that did not work', async () => {
    const ip = ipOf();
    for (let i = 0; i < 50; i++)
      await db.insert(authAttempts).values({ kind: 'reset', email: '', ip });
    const res = await http
      .post('/api/auth/reset')
      .set('x-forwarded-for', ip)
      .send({ token: 'x', password: 'whatever-it-is' })
      .expect(429);
    expect(res.body.message).toBe('too_many_attempts');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('deleting the account: the password first, then no row of the user is left in any table', async () => {
    const user = await register('leaver');
    const auth = bearer(user);
    const id = user.user.id;
    // Something in many places: weight, the questionnaire, the meals, a food and an exercise of one's own.
    await http
      .post('/api/me/body-metrics')
      .set(auth)
      .send({ measuredOn: new Date().toISOString().slice(0, 10), weightKg: 80 })
      .expect(204);
    await http
      .put('/api/me/nutrition/profile')
      .set(auth)
      .send({
        sex: 'male',
        birthDate: '1995-01-01',
        heightCm: 180,
        activity: 'moderate',
        goal: 'maintain',
        customTargets: null,
      })
      .expect(200);
    const meals = (await http.get('/api/me/nutrition/meals').set(auth).expect(200)).body as {
      id: string;
    }[];
    const food = (
      await http
        .post('/api/me/foods')
        .set(auth)
        .send({ name: `Своё ${run}`, kcal: 100, protein: 5, fat: 2, carbs: 15, measures: [] })
        .expect(201)
    ).body as { id: string };
    await http
      .post('/api/me/nutrition/entries')
      .set(auth)
      .send({
        clientId: randomUUID(),
        date: new Date().toISOString().slice(0, 10),
        mealId: meals[0].id,
        foodId: food.id,
        grams: 100,
      })
      .expect(201);
    await http
      .post('/api/me/exercises')
      .set(auth)
      .send({ name: `Своё упражнение ${run}`, primaryMuscle: 'lats', equipment: ['cable'] })
      .expect(201);
    await db.insert(aiCounters).values({ key: `user:${id}:2026-12-24`, count: 3 });
    await db.insert(authAttempts).values({ kind: 'login', email: user.user.email, ip: ipOf() });

    const ip = ipOf();
    const wrong = await http
      .delete('/api/me')
      .set(auth)
      .set('x-forwarded-for', ip)
      .send({ password: 'not-it-at-all' })
      .expect(400);
    expect(wrong.body.message).toBe('wrong_password');
    expect(await db.query.users.findFirst({ where: eq(users.id, id) })).toBeDefined();

    await http
      .delete('/api/me')
      .set(auth)
      .set('x-forwarded-for', ip)
      .send({ password: PASSWORD })
      .expect(204);

    // Every table with a user_id or an owner_id: nothing of this user.
    const columns = await db.execute<{ table_name: string; column_name: string }>(sql`
      select table_name, column_name from information_schema.columns
      where table_schema = 'public' and column_name in ('user_id', 'owner_id')`);
    expect(columns.rows.length).toBeGreaterThan(10);
    const left: string[] = [];
    for (const { table_name: table, column_name: column } of columns.rows) {
      const found = await db.execute<{ n: number }>(
        sql`select count(*)::int as n from ${sql.identifier(table)} where ${sql.identifier(column)} = ${id}`,
      );
      if ((found.rows[0]?.n ?? 0) > 0) left.push(`${table}.${column}`);
    }
    expect(left).toEqual([]);
    // What is kept by a name and not by a key.
    expect(
      await db.query.aiCounters.findMany({ where: sql`${aiCounters.key} like ${`user:${id}:%`}` }),
    ).toEqual([]);
    expect(
      await db.query.authAttempts.findMany({ where: eq(authAttempts.email, user.user.email) }),
    ).toEqual([]);
    expect(await db.query.refreshTokens.findMany({ where: eq(refreshTokens.userId, id) })).toEqual(
      [],
    );
    created.splice(created.indexOf(id), 1);
    await login('leaver').expect(401);
  });

  it('the list of users: name, address, role, the day of the last workout, search; no more', async () => {
    const owner = await register('lister');
    await makeAdmin(owner);
    const someone = await register('findable');
    await http.get('/api/admin/users').set(bearer(someone)).expect(403);

    const found = await http
      .get('/api/admin/users')
      .query({ q: `e2e-account-findable-${run}` })
      .set(bearer(owner))
      .expect(200);
    const item = (found.body.items as { id: string }[]).find((i) => i.id === someone.user.id);
    expect(item).toEqual({
      id: someone.user.id,
      displayName: 'findable',
      email: email('findable'),
      role: 'user',
      createdAt: expect.any(String),
      lastWorkoutOn: null,
    });
    // Search by the name and by a part of the address, a wildcard is not one.
    const byName = await http
      .get('/api/admin/users')
      .query({ q: 'findable' })
      .set(bearer(owner))
      .expect(200);
    expect((byName.body.items as { id: string }[]).map((i) => i.id)).toContain(someone.user.id);
    const none = await http
      .get('/api/admin/users')
      .query({ q: `%${run}%zz_` })
      .set(bearer(owner))
      .expect(200);
    expect(none.body.items).toEqual([]);
    // Nothing of the training beyond a day: the keys of an item are those and no others.
    expect(Object.keys(found.body.items[0]).sort()).toEqual(
      ['createdAt', 'displayName', 'email', 'id', 'lastWorkoutOn', 'role'].sort(),
    );
  });

  it('a role taken away stops at the next request; the only administrator keeps it', async () => {
    const boss = await register('boss');
    const deputy = await register('deputy');
    await makeAdmin(boss);
    await makeAdmin(deputy);
    await http.get('/api/admin/ping').set(bearer(deputy)).expect(200);

    // The token still says «admin»; the database says «user» — and the database decides.
    await http
      .put(`/api/admin/users/${deputy.user.id}/role`)
      .set(bearer(boss))
      .send({ role: 'user' })
      .expect(204);
    await http.get('/api/admin/ping').set(bearer(deputy)).expect(403);
    await http
      .put(`/api/admin/users/${deputy.user.id}/role`)
      .set(bearer(boss))
      .send({ role: 'admin' })
      .expect(204);
    await http.get('/api/admin/ping').set(bearer(deputy)).expect(200);
    await http
      .put(`/api/admin/users/${randomUUID()}/role`)
      .set(bearer(boss))
      .send({ role: 'user' })
      .expect(404);
    await http
      .put(`/api/admin/users/${deputy.user.id}/role`)
      .set(bearer(boss))
      .send({ role: 'owner' })
      .expect(400);
  });

  it('the only administrator cannot step down nor delete the account: 409 last_admin', async () => {
    const lone = await register('lone');
    await makeAdmin(lone);
    // The others (of other tests, of the person who tries it by hand) are taken away only inside
    // a transaction that is rolled back: nobody else sees it.
    const rolledBack = new Error('rolled back');
    await db
      .transaction(async (tx) => {
        await tx
          .update(users)
          .set({ role: 'user' })
          .where(sql`${users.role} = 'admin' and ${users.id} <> ${lone.user.id}`);
        const repository = new DrizzleUserRepository(tx);
        await expect(repository.setRole(lone.user.id, 'user')).rejects.toBeInstanceOf(
          LastAdminError,
        );
        await expect(repository.deleteAccount(lone.user.id)).rejects.toBeInstanceOf(LastAdminError);
        // With a second one the first may go.
        const [other] = await tx
          .select({ id: users.id })
          .from(users)
          .where(sql`${users.id} <> ${lone.user.id}`)
          .limit(1);
        await tx.update(users).set({ role: 'admin' }).where(eq(users.id, other.id));
        await repository.setRole(lone.user.id, 'user');
        throw rolledBack;
      })
      .catch((e: unknown) => {
        if (e !== rolledBack) throw e;
      });
    expect((await db.query.users.findFirst({ where: eq(users.id, lone.user.id) }))?.role).toBe(
      'admin',
    );
  });
});
