/**
 * End-to-end: dry or cooked in «Словами» (task 065). Grains, pasta and the like are the cooked
 * ones unless the phrase says «сухой / сырой / крупа» (and the kk / en words); the pair comes
 * from the data (`foods.counterpart_id`), not from the name; cases of the words find the same
 * food as the nominative (the model's «рис» is checked in meal-parse.e2e). Needs a migrated + seeded
 * database (DATABASE_URL); skipped otherwise.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { loadConfig } from './shared/config/config.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { foods, users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;

interface Item {
  foodId: string | null;
  name: string;
  grams: number;
  kcal: number;
  form: 'dry' | 'cooked' | null;
  alternative: {
    foodId: string;
    name: string;
    form: string;
    grams: number;
    per100: { kcal: number };
  } | null;
}

/** What a phrase finds: the slugs, in order, and the grams of the first. */
const TABLE: [phrase: string, slugs: string[], grams?: number, locale?: string][] = [
  ['200 г риса', ['rice-cooked'], 200],
  ['200 г сухого риса', ['rice-dry'], 200],
  ['200 г сырого риса', ['rice-dry'], 200],
  ['стакан кефира', ['kefir-2-5'], 250],
  ['150 г гречки', ['buckwheat-cooked'], 150],
  ['100 г гречневой крупы', ['buckwheat-dry'], 100],
  ['100 г гречки сухой', ['buckwheat-dry'], 100],
  ['200 г курицы', ['chicken-breast-cooked'], 200],
  ['200 г макарон', ['pasta-cooked'], 200],
  ['100 г сырых макарон', ['pasta-dry'], 100],
  ['макароны с курицей', ['pasta-cooked', 'chicken-breast-cooked']],
  ['150 г пшена', ['millet-cooked'], 150],
  ['100 г булгура', ['bulgur-cooked'], 100],
  ['100 г сухого булгура', ['bulgur-dry'], 100],
  ['100 г творога', ['cottage-cheese-5'], 100],
  ['150 г картошки', ['potato-boiled'], 150],
  ['200 г риса и 150 г гречки', ['rice-cooked', 'buckwheat-cooked'], 200],
  ['рис', ['rice-cooked']],
  ['крупа гречневая 80 г', ['buckwheat-dry'], 80],
  ['200 г күріш', ['rice-cooked'], 200, 'kk'],
  ['құрғақ күріш 100 г', ['rice-dry'], 100, 'kk'],
  ['200 g rice', ['rice-cooked'], 200, 'en'],
  ['100 g dry rice', ['rice-dry'], 100, 'en'],
  ['100 g raw buckwheat', ['buckwheat-dry'], 100, 'en'],
];

describe.skipIf(!hasDb)('dry or cooked in words', () => {
  let plain: INestApplication;
  let db: Db;
  const created: string[] = [];

  const register = async (http: ReturnType<typeof request>, name: string) => {
    const reg = await http
      .post('/api/auth/register')
      .send({ email: `e2e-${name}-${run}@example.com`, password: 'password123', displayName: name })
      .expect(201);
    created.push(reg.body.user.id);
    return { authorization: `Bearer ${reg.body.accessToken}` };
  };
  const slugId = async (slug: string) =>
    (await db.query.foods.findFirst({ where: eq(foods.slug, slug), columns: { id: true } }))!.id;
  const parse = async (
    http: ReturnType<typeof request>,
    auth: { authorization: string },
    text: string,
    locale?: string,
  ) =>
    (
      await http
        .post('/api/me/nutrition/parse')
        .set(auth)
        .send({ text, ...(locale && { locale }) })
        .expect(200)
    ).body as { mode: string; items: Item[] };

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    plain = await createApp({ ...loadConfig(), ai: { provider: 'none', apiKey: '', model: null } });
    await plain.init();
    db = plain.get<Db>(DB);
  });

  afterAll(async () => {
    if (created.length) {
      await db.delete(users).where(inArray(users.id, created));
    }
    await plain?.close();
  });

  it(`${String(TABLE.length)} phrases with cases, dry words and three languages find the right food`, async () => {
    const http = request(plain.getHttpServer());
    const auth = await register(http, 'form-table');
    const wrong: string[] = [];
    for (const [phrase, slugs, grams, locale] of TABLE) {
      const res = await parse(http, auth, phrase, locale);
      const want = await Promise.all(slugs.map(slugId));
      const got = res.items.map((i) => i.foodId);
      if (JSON.stringify(got) !== JSON.stringify(want) || (grams && res.items[0]?.grams !== grams))
        wrong.push(
          `${phrase} → ${res.items.map((i) => `${i.name} ${String(i.grams)}`).join(' | ')}`,
        );
    }
    expect(wrong).toEqual([]);
  });

  it('«200 г риса» is the cooked one (260 kcal, not 688) and carries the dry one to switch to', async () => {
    const http = request(plain.getHttpServer());
    const auth = await register(http, 'form-pair');
    const [rice] = (await parse(http, auth, '200 г риса')).items;
    expect(rice).toMatchObject({ foodId: await slugId('rice-cooked'), form: 'cooked', grams: 200 });
    expect(rice?.kcal).toBe(260);
    expect(rice?.alternative).toMatchObject({
      foodId: await slugId('rice-dry'),
      form: 'dry',
      grams: 200,
      per100: { kcal: 344 },
    });
    const [dry] = (await parse(http, auth, '200 г сухого риса')).items;
    expect(dry).toMatchObject({ foodId: await slugId('rice-dry'), form: 'dry', kcal: 688 });
    expect(dry?.alternative).toMatchObject({ foodId: await slugId('rice-cooked'), form: 'cooked' });
    // The usual portion of each form, when no amount is said.
    const [portion] = (await parse(http, auth, 'порция сухого риса')).items;
    expect(portion?.alternative?.grams).toBe(200);
    // A food with one form only, or a dish: nothing to switch to.
    const [banana] = (await parse(http, auth, 'банан')).items;
    expect(banana).toMatchObject({ form: null, alternative: null });
  });
});
