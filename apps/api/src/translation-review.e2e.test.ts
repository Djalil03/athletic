// Task 029: the read-through of machine translations — the queue, the quick edit, what follows.
import type { INestApplication } from '@nestjs/common';
import { and, eq, inArray, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { exercises, exerciseTranslations, users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = Date.now().toString(36);
type Auth = Record<string, string>;
interface Row {
  id: string;
  slug: string;
  reviewPriority: boolean;
  translations: { locale: string; name: string; aliases: string[]; status: string }[];
}

describe.skipIf(!hasDb)('translation read-through', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  let admin: Auth;
  let user: Auth;
  const created: string[] = [];
  let probe: { id: string; before: Row['translations'] } | null = null;

  const register = async (name: string) => {
    const email = `e2e-${name}-${run}@example.com`;
    const reg = await http
      .post('/api/auth/register')
      .send({ email, password: 'password123', displayName: name })
      .expect(201);
    created.push(reg.body.user.id);
    return { id: reg.body.user.id as string, email, token: reg.body.accessToken as string };
  };

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
    const a = await register('review-admin');
    await db.update(users).set({ role: 'admin' }).where(eq(users.id, a.id));
    const login = await http
      .post('/api/auth/login')
      .send({ email: a.email, password: 'password123' })
      .expect(200);
    admin = { authorization: `Bearer ${login.body.accessToken}` };
    user = { authorization: `Bearer ${(await register('review-user')).token}` };
  });

  afterAll(async () => {
    if (db) {
      // The probed exercise goes back to the import's draft, as it was.
      if (probe) {
        for (const t of probe.before)
          await db
            .update(exerciseTranslations)
            .set({ name: t.name, aliases: t.aliases, status: t.status as 'machine' | 'reviewed' })
            .where(
              and(
                eq(exerciseTranslations.exerciseId, probe.id),
                eq(exerciseTranslations.locale, t.locale as 'ru'),
              ),
            );
        await db
          .update(exercises)
          .set({ updatedAt: sql`imported_at` })
          .where(eq(exercises.id, probe.id));
      }
      if (created.length) await db.delete(users).where(inArray(users.id, created));
    }
    await app?.close();
  });

  it('the queue: only drafts in the chosen language, the 100 most used first', async () => {
    const queue = (
      await http
        .get('/api/admin/exercises')
        .query({ translationStatus: 'machine', locale: 'kk' })
        .set(admin)
        .expect(200)
    ).body as Row[];
    expect(queue.length).toBeGreaterThan(100);
    expect(
      queue.every((e) => e.translations.find((t) => t.locale === 'kk')?.status === 'machine'),
    ).toBe(true);
    const firstOther = queue.findIndex((e) => !e.reviewPriority);
    expect(queue.slice(0, firstOther).every((e) => e.reviewPriority)).toBe(true);
    expect(queue.slice(firstOther).some((e) => e.reviewPriority)).toBe(false);

    const top = (
      await http.get('/api/admin/exercises').query({ priority: 'top100' }).set(admin).expect(200)
    ).body as Row[];
    expect(top).toHaveLength(100);
    await http
      .get('/api/admin/exercises')
      .query({ translationStatus: 'draft' })
      .set(admin)
      .expect(400);
  });

  it('a name, two aliases and «вычитано»: the alias finds it, the mark is gone', async () => {
    const top = (
      await http
        .get('/api/admin/exercises')
        .query({ priority: 'top100', translationStatus: 'machine', locale: 'ru' })
        .set(admin)
        .expect(200)
    ).body as Row[];
    const target = top[0];
    const db0 = await db.query.exerciseTranslations.findMany({
      where: inArray(exerciseTranslations.exerciseId, [target.id]),
    });
    probe = { id: target.id, before: db0 };
    const alias = `зальное-${run}`;

    const saved = await http
      .patch(`/api/admin/exercises/${target.id}/translations/ru`)
      .set(admin)
      .send({ name: `Вычитанное ${run}`, aliases: [alias, ` второе-${run} `], status: 'reviewed' })
      .expect(200);
    expect(
      saved.body.translations.find((t: { locale: string }) => t.locale === 'ru'),
    ).toMatchObject({
      name: `Вычитанное ${run}`,
      aliases: [alias, `второе-${run}`],
      status: 'reviewed',
    });

    const found = (await http.get('/api/exercises').query({ query: alias }).set(user).expect(200))
      .body.items as { id: string }[];
    expect(found[0].id).toBe(target.id);
    const card = await http.get(`/api/exercises/${target.id}`).set(user).expect(200);
    expect(card.body).toMatchObject({ name: `Вычитанное ${run}`, translationStatus: 'reviewed' });

    // Out of the queue; edited, so the import leaves it as it is.
    const queue = (
      await http
        .get('/api/admin/exercises')
        .query({ translationStatus: 'machine', locale: 'ru' })
        .set(admin)
        .expect(200)
    ).body as Row[];
    expect(queue.map((e) => e.id)).not.toContain(target.id);
    const row = await db.query.exercises.findFirst({ where: eq(exercises.id, target.id) });
    expect(row!.updatedAt.getTime()).toBeGreaterThan(row!.importedAt!.getTime() + 1000);
  });

  it('checks the edit per field and is closed to users', async () => {
    const [any] = (
      await http.get('/api/admin/exercises').query({ priority: 'top100' }).set(admin).expect(200)
    ).body as Row[];
    const bad = await http
      .patch(`/api/admin/exercises/${any.id}/translations/kk`)
      .set(admin)
      .send({ name: ' ', aliases: [''] })
      .expect(400);
    expect(bad.body.details).toEqual(
      expect.arrayContaining([
        { path: 'name', code: 'required' },
        { path: 'aliases', code: 'invalid_value' },
      ]),
    );
    await http
      .patch(`/api/admin/exercises/${any.id}/translations/de`)
      .set(admin)
      .send({ status: 'reviewed' })
      .expect(400);
    await http
      .patch(`/api/admin/exercises/${any.id}/translations/ru`)
      .set(user)
      .send({ status: 'reviewed' })
      .expect(403);
  });
});
