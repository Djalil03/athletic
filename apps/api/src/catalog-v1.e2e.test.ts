/**
 * End-to-end: catalogue v1 as seeded (task 034) — the exercise snapshot the unit test counts the
 * volume with is the catalogue's, the programmes are drafts, and the admin editor's own check
 * (a PUT of what GET returned) accepts them. Needs a database seeded after db:import:exercises;
 * without the imported set the seed skips these programmes, and so does this test.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { eq, inArray, isNull } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { exercises, programs, users } from './shared/db/schema.js';
import { CATALOG_V1 } from './shared/db/seed/catalog-v1.js';
import facts from './shared/db/seed/catalog-v1.exercises.json' with { type: 'json' };

const hasDb = Boolean(process.env.DATABASE_URL);
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;

describe.skipIf(!hasDb)('catalogue v1 as seeded', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  let admin: { authorization: string };
  let seeded: { id: string; slug: string; published: boolean }[] = [];
  const created: string[] = [];

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    app = await createApp();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
    seeded = await db
      .select({ id: programs.id, slug: programs.slug, published: programs.published })
      .from(programs)
      .where(
        inArray(
          programs.slug,
          CATALOG_V1.map((p) => p.slug),
        ),
      );
    const email = `e2e-v1-admin-${run}@example.com`;
    const reg = await http
      .post('/api/auth/register')
      .send({ email, password: 'password123', displayName: 'v1' })
      .expect(201);
    created.push(reg.body.user.id);
    await db.update(users).set({ role: 'admin' }).where(eq(users.id, reg.body.user.id));
    const login = await http.post('/api/auth/login').send({ email, password: 'password123' });
    admin = { authorization: `Bearer ${login.body.accessToken}` };
  });

  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    await app?.close();
  });

  it('the exercise snapshot is the catalogue as it is', async (ctx) => {
    if (seeded.length === 0) ctx.skip();
    const slugs = Object.keys(facts);
    const rows = await db
      .select({
        slug: exercises.slug,
        equipment: exercises.equipment,
        primaryMuscles: exercises.primaryMuscles,
        secondaryMuscles: exercises.secondaryMuscles,
      })
      .from(exercises)
      .where(inArray(exercises.slug, slugs));
    const shared = await db
      .select({ slug: exercises.slug })
      .from(exercises)
      .where(isNull(exercises.ownerId));
    expect(rows).toHaveLength(slugs.length);
    expect(shared.length).toBeGreaterThan(slugs.length);
    for (const r of rows) {
      const f = (facts as Record<string, Record<string, unknown>>)[r.slug];
      expect({ slug: r.slug, ...f }).toMatchObject({
        slug: r.slug,
        equipment: r.equipment,
        primaryMuscles: r.primaryMuscles,
        secondaryMuscles: r.secondaryMuscles,
      });
    }
  });

  it('seeded as drafts the editor accepts as they are', async (ctx) => {
    if (seeded.length === 0) ctx.skip();
    for (const p of seeded) {
      const { body } = await http.get(`/api/admin/programs/${p.id}`).set(admin).expect(200);
      expect(body.translations.map((t: { locale: string }) => t.locale).sort()).toEqual([
        'en',
        'kk',
        'ru',
      ]);
      expect(body.missingLocales).toEqual([]);
      // What the editor sends back: everything but the read-only fields.
      const {
        id: _i,
        activeUsers: _a,
        missingLocales: _m,
        published: _p,
        updatedAt,
        ...draft
      } = body;
      draft.expectedUpdatedAt = updatedAt;
      draft.sessions = draft.sessions.map(
        ({
          position: _s,
          exercises: slots,
          ...s
        }: {
          position: number;
          exercises: { position: number }[];
        }) => ({
          ...s,
          exercises: slots.map(({ position: _e, ...e }) => e),
        }),
      );
      await http.put(`/api/admin/programs/${p.id}`).set(admin).send(draft).expect(200);
    }
  });
});
