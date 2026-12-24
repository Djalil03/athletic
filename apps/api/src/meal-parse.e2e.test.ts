/**
 * End-to-end: food in words (task 055, SPEC app-v2 N4–N5). The model is Groq with its HTTP
 * stubbed: what it answers is matched in our base (grams by measure or the usual portion), not
 * found — its estimate; an error, a timeout or no JSON — the basic reading; over the limits — the
 * basic reading without asking it; the log has no words of the user; with no provider all works
 * the basic way. The users and the counters are removed in afterAll. Needs a migrated + seeded
 * database (DATABASE_URL); skipped otherwise.
 */
import { randomUUID } from 'node:crypto';
import { Logger, type INestApplication } from '@nestjs/common';
import { eq, inArray, like } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { loadConfig } from './shared/config/config.js';
import type { Db } from './shared/db/client.js';
import { DB } from './shared/db/db.module.js';
import { aiCounters, foods, users } from './shared/db/schema.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;

interface Parsed {
  mode: 'ai' | 'basic';
  items: {
    text: string;
    foodId: string | null;
    name: string;
    grams: number;
    kcal: number;
    source: string;
    needsConfirm: boolean;
  }[];
}
type Auth = { authorization: string };
type Model = { items: object[] } | 'error' | 'timeout' | 'not-json';

describe.skipIf(!hasDb)('food in words', () => {
  let app: INestApplication;
  let plain: INestApplication;
  let http: ReturnType<typeof request>;
  let db: Db;
  let asked = 0;
  let model: Model = 'error';
  const created: string[] = [];

  const register = async (name: string, on = http) => {
    const reg = await on
      .post('/api/auth/register')
      .send({ email: `e2e-${name}-${run}@example.com`, password: 'password123', displayName: name })
      .expect(201);
    created.push(reg.body.user.id);
    return {
      auth: { authorization: `Bearer ${reg.body.accessToken}` },
      id: reg.body.user.id as string,
    };
  };
  const slugId = async (slug: string) =>
    (await db.query.foods.findFirst({ where: eq(foods.slug, slug), columns: { id: true } }))!.id;
  const parse = async (auth: Auth, text: string, on = http) =>
    (await on.post('/api/me/nutrition/parse').set(auth).send({ text }).expect(200)).body as Parsed;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    // Only the model's address is answered here; nothing else of the API fetches.
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (!String(url).startsWith('https://api.groq.com/')) throw new Error(`unexpected ${url}`);
        asked++;
        if (model === 'timeout')
          return Promise.reject(new DOMException('The operation timed out', 'TimeoutError'));
        if (model === 'error') return Promise.resolve(new Response('down', { status: 503 }));
        const content = model === 'not-json' ? 'Here are the items: манты' : JSON.stringify(model);
        return Promise.resolve(
          new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
        );
      }),
    );
    app = await createApp({
      ...loadConfig(),
      ai: { provider: 'groq', apiKey: 'test', model: null },
    });
    await app.init();
    http = request(app.getHttpServer());
    db = app.get<Db>(DB);
    plain = await createApp({ ...loadConfig(), ai: { provider: 'none', apiKey: '', model: null } });
    await plain.init();
  });

  afterEach(() => {
    asked = 0;
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    if (created.length) {
      await db.delete(users).where(inArray(users.id, created));
      await db.delete(aiCounters).where(like(aiCounters.key, 'user:%'));
    }
    await db.delete(aiCounters).where(like(aiCounters.key, 'global:%'));
    await app?.close();
    await plain?.close();
  });

  it('«картошка вареная с курицей» → boiled potatoes and chicken breast of the base, usual portions', async () => {
    const { auth } = await register('parse-potato');
    model = {
      items: [
        { name: 'картофель отварной', amount: 1, unit: 'portion', amountEstimated: true },
        { name: 'куриная грудка отварная', amount: 1, unit: 'portion', amountEstimated: true },
      ],
    };
    const res = await parse(auth, 'картошка вареная с курицей');
    expect(res.mode).toBe('ai');
    expect(res.items).toMatchObject([
      {
        foodId: await slugId('potato-boiled'),
        name: 'Картофель отварной',
        grams: 200,
        source: 'base',
      },
      { foodId: await slugId('chicken-breast-cooked'), grams: 150, source: 'base' },
    ]);
    expect(res.items[0].kcal).toBeGreaterThan(0);
  });

  it('«3 манты и кефир» → 3 pieces of manty, a cup of kefir; «шаурма средняя» → the dish', async () => {
    const { auth } = await register('parse-manty');
    model = {
      items: [
        { name: 'манты', amount: 3, unit: 'pcs', amountEstimated: false },
        { name: 'кефир', amount: 1, unit: 'cup', amountEstimated: true },
      ],
    };
    const manty = await parse(auth, '3 манты и кефир');
    expect(manty.items[0]).toMatchObject({
      foodId: await slugId('manty'),
      grams: 135,
      source: 'base',
    });
    expect(manty.items[1]).toMatchObject({ grams: 250, source: 'base' });
    expect(manty.items[1].name).toMatch(/^Кефир/);

    model = { items: [{ name: 'шаурма', amount: 1, unit: 'pcs', amountEstimated: true }] };
    const shawarma = await parse(auth, 'шаурма средняя');
    expect(shawarma.items).toMatchObject([
      { foodId: await slugId('shawarma'), grams: 300, source: 'base' },
    ]);
  });

  it('not in the base with the model’s per100 → estimate; with nothing → unknown; over 3 kg → confirm', async () => {
    const { auth } = await register('parse-estimate');
    model = {
      items: [
        {
          name: 'опунция жареная во фритюре',
          amount: 200,
          unit: 'g',
          amountEstimated: false,
          per100: { kcal: 150, protein: 1, fat: 9, carbs: 15 },
        },
        { name: 'бозбаш из щавеля', amount: 1, unit: 'portion', amountEstimated: true },
        { name: 'картофель отварной', amount: 3500, unit: 'g', amountEstimated: false },
      ],
    };
    const res = await parse(auth, 'опунция жареная, бозбаш и 3,5 кг картошки');
    expect(res.items).toMatchObject([
      { foodId: null, source: 'estimate', grams: 200, kcal: 300 },
      { foodId: null, source: 'unknown', kcal: 0 },
      { source: 'base', grams: 3500, needsConfirm: true },
    ]);
  });

  it.each(['error', 'timeout', 'not-json'] as const)(
    'the model gives %s → basic, 200',
    async (bad) => {
      const { auth } = await register(`parse-${bad}`);
      model = bad;
      const res = await parse(auth, '3 манты и кефир');
      expect(asked).toBe(1);
      expect(res.mode).toBe('basic');
      // The basic reading still finds the base: «манты» by its name, 3 pieces.
      expect(res.items[0]).toMatchObject({ foodId: await slugId('manty'), grams: 135 });
    },
  );

  it('the 31st reading of the day → basic without asking the model; the global minute limit too', async () => {
    const { auth, id } = await register('parse-limit');
    model = { items: [{ name: 'манты', amount: 3, unit: 'pcs', amountEstimated: false }] };
    const day = new Date().toISOString().slice(0, 10);
    await db.insert(aiCounters).values({ key: `user:${id}:${day}`, count: 30 });
    expect((await parse(auth, '3 манты')).mode).toBe('basic');
    expect(asked).toBe(0);

    const other = await register('parse-global');
    // This minute and the next, should the clock turn over in between.
    const now = Date.now();
    for (const t of [now, now + 60_000])
      await db
        .insert(aiCounters)
        .values({ key: `global:${new Date(t).toISOString().slice(0, 16)}`, count: 25 })
        .onConflictDoUpdate({ target: aiCounters.key, set: { count: 25 } });
    expect((await parse(other.auth, '3 манты')).mode).toBe('basic');
    expect(asked).toBe(0);
    await db.delete(aiCounters).where(like(aiCounters.key, 'global:%'));
    expect((await parse(other.auth, '3 манты')).mode).toBe('ai');
  });

  it('25 at once → exactly 25 to the model, the 26th basic; over the day spends no minute; the day is the client’s (task 058)', async () => {
    // Far enough from the turn of the minute for all of it to be one minute.
    const second = new Date().getUTCSeconds();
    if (second > 45) await new Promise((r) => setTimeout(r, (61 - second) * 1000));
    await db.delete(aiCounters).where(like(aiCounters.key, 'global:%'));
    model = { items: [{ name: 'манты', amount: 3, unit: 'pcs', amountEstimated: false }] };
    const { auth } = await register('parse-burst');
    const modes = await Promise.all(
      Array.from({ length: 25 }, () => parse(auth, '3 манты').then((r) => r.mode)),
    );
    expect(asked).toBe(25);
    expect(modes.filter((m) => m === 'ai')).toHaveLength(25);
    expect((await parse(auth, '3 манты')).mode).toBe('basic');
    expect(asked).toBe(25);

    await db.delete(aiCounters).where(like(aiCounters.key, 'global:%'));
    const tired = await register('parse-tired');
    const utcDay = new Date().toISOString().slice(0, 10);
    await db.insert(aiCounters).values({ key: `user:${tired.id}:${utcDay}`, count: 30 });
    const on = async (date?: string) =>
      (
        await http
          .post('/api/me/nutrition/parse')
          .set(tired.auth)
          .send({ text: '3 манты', ...(date && { date }) })
          .expect(200)
      ).body as Parsed;
    expect((await on()).mode).toBe('basic');
    const minute = await db.select().from(aiCounters).where(like(aiCounters.key, 'global:%'));
    expect(minute.map((r) => r.count)).toEqual([0]);
    // Tomorrow by the client's clock is a day of its own; a date far off counts as UTC today.
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    expect((await on(tomorrow)).mode).toBe('ai');
    expect((await on('2020-01-01')).mode).toBe('basic');
  }, 30_000);

  it('the log has the provider, the mode and the count — never the words', async () => {
    const { auth } = await register('parse-log');
    const log = vi.spyOn(Logger.prototype, 'log');
    try {
      model = { items: [{ name: 'манты', amount: 3, unit: 'pcs', amountEstimated: false }] };
      await parse(auth, 'секретный ужин: 3 манты');
      const lines = log.mock.calls.map((c) => c.map(String).join(' '));
      expect(lines.some((l) => l.includes('provider=groq mode=ai items=1'))).toBe(true);
      expect(lines.some((l) => l.includes('секретный') || l.includes('манты'))).toBe(false);
    } finally {
      log.mockRestore();
    }
  });

  it('without a model, everyday words find the base by their aliases (task 058)', async () => {
    const plainHttp = request(plain.getHttpServer());
    const { auth } = await register('parse-words', plainHttp);
    const ids = async (text: string, locale?: string) => {
      const res = await plainHttp
        .post('/api/me/nutrition/parse')
        .set(auth)
        .send({ text, ...(locale && { locale }) })
        .expect(200);
      expect(res.body.mode).toBe('basic');
      return (res.body as Parsed).items.map((i) => i.foodId);
    };
    expect(await ids('картошка вареная с курицей')).toEqual([
      await slugId('potato-boiled'),
      await slugId('chicken-breast-cooked'),
    ]);
    const three = await ids('гречка с курицей и салат');
    expect(three.slice(0, 2)).toEqual([
      await slugId('buckwheat-cooked'),
      await slugId('chicken-breast-cooked'),
    ]);
    expect(three).toHaveLength(3);
    expect(three.every((id) => id !== null)).toBe(true);
    const manty = await ids('3 манты и кефир');
    expect(manty[0]).toBe(await slugId('manty'));
    expect(manty[1]).toBe(await slugId('kefir-2-5'));
    expect(await ids('картоп пен тауық', 'kk')).toEqual([
      await slugId('potato-boiled'),
      await slugId('chicken-breast-cooked'),
    ]);
  });

  it('one’s own «примерно» (task 058): after our base, found by its name otherwise', async () => {
    const plainHttp = request(plain.getHttpServer());
    const { auth } = await register('parse-guess', plainHttp);
    for (const name of ['Картофель отварной', 'Опунция жареная'])
      await plainHttp
        .post('/api/me/foods')
        .set(auth)
        .send({ name, estimate: true, kcal: 150, protein: 1, fat: 9, carbs: 15, measures: [] })
        .expect(201);
    const res = await parse(auth, 'картофель отварной и опунция жареная', plainHttp);
    expect(res.items[0]?.foodId).toBe(await slugId('potato-boiled'));
    expect(res.items[1]).toMatchObject({ name: 'Опунция жареная', source: 'base' });
  });

  it('AI_PROVIDER=none: the basic reading; an empty or too long phrase — invalid_text', async () => {
    const plainHttp = request(plain.getHttpServer());
    const { auth } = await register('parse-none', plainHttp);
    const res = await parse(auth, '200 г творога и банан', plainHttp);
    expect(asked).toBe(0);
    expect(res.mode).toBe('basic');
    expect(res.items).toHaveLength(2);
    expect(res.items[0]).toMatchObject({ grams: 200, source: 'base' });
    // A shared word is no match: not «Колбаса варёная», not «Гречка с курицей».
    const words = await parse(auth, 'картошка вареная с курицей', plainHttp);
    expect(words.items.map((i) => i.name).join(' ')).not.toMatch(/Колбаса|Гречка/);
    for (const text of ['   ', 'а'.repeat(301)]) {
      const bad = await plainHttp
        .post('/api/me/nutrition/parse')
        .set(auth)
        .send({ text })
        .expect(400);
      expect(JSON.stringify(bad.body)).toContain('invalid_text');
    }
  });

  it('task 065: the model’s «рис» is the cooked one; «сухой рис» and «гречневой крупы» the dry ones; the case of «кефира» does not matter', async () => {
    const { auth } = await register('form-ai');
    model = {
      items: [
        { name: 'рис', amount: 150, unit: 'g', amountEstimated: false },
        { name: 'сухой рис', amount: 50, unit: 'g', amountEstimated: false },
        { name: 'гречневой крупы', amount: 60, unit: 'g', amountEstimated: false },
        { name: 'кефира', amount: 1, unit: 'cup', amountEstimated: false },
      ],
    };
    const res = await parse(auth, 'обед: рис, сухой рис, крупа, кефир');
    expect(res.mode).toBe('ai');
    expect(res.items.map((i) => i.foodId)).toEqual(
      await Promise.all(['rice-cooked', 'rice-dry', 'buckwheat-dry', 'kefir-2-5'].map(slugId)),
    );
  });
});
