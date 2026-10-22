// Task 024: the catalogue import is idempotent and leaves alone what the admin edited.
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DrizzleExerciseRepository } from './modules/catalog/infrastructure/drizzle-exercise.repository.js';
import { createDb, type Db } from './shared/db/client.js';
import { exercises } from './shared/db/schema.js';
import type { SourceExercise } from './shared/db/seed/catalog/free-exercise-db.js';
import { importCatalog, type ImportInput } from './shared/db/seed/catalog/import.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const run = Date.now().toString(36);

const source = (id: string, name: string): SourceExercise => ({
  id,
  name,
  force: 'pull',
  level: 'beginner',
  mechanic: 'isolation',
  equipment: 'dumbbell',
  primaryMuscles: ['forearms'],
  secondaryMuscles: ['biceps'],
  instructions: ['Stand up straight.', '', 'Curl the weights.'],
  category: 'strength',
  images: [`${id}/0.jpg`, `${id}/1.jpg`],
});

describe.skipIf(!hasDb)('catalogue import', () => {
  let db: Db;
  let close: () => Promise<void>;
  const a = source(`E2E_${run}_Hammer`, `E2E ${run} Hammer Curls`);
  const b = source(`E2E_${run}_Reverse`, `E2E ${run} Reverse Curl`);
  const downloads: string[] = [];
  const input = (set: SourceExercise[]): ImportInput => ({
    source: set,
    ru: {
      [a.id]: {
        name: 'Молотковые сгибания',
        technique: ['Встаньте прямо.', 'Согните руки.'],
        aliases: ['молотки'],
      },
      [b.id]: { name: 'Обратные сгибания', technique: ['Встаньте прямо.', 'Согните руки.'] },
    },
    kk: {
      [a.id]: { name: 'Балғалық бүгу', technique: ['Тік тұрыңыз.', 'Қолдарды бүгіңіз.'] },
      [b.id]: { name: 'Кері бүгу', technique: ['Тік тұрыңыз.', 'Қолдарды бүгіңіз.'] },
    },
    images: (e, slug) => {
      downloads.push(e.id);
      return Promise.resolve(e.images.map((_, i) => `exercises/${slug}/${String(i)}.webp`));
    },
  });
  const rowOf = (id: string) =>
    db.query.exercises.findFirst({
      where: eq(exercises.sourceRef, id),
      with: { translations: true },
    });

  beforeAll(() => {
    const c = createDb(process.env.DATABASE_URL!);
    db = c.db;
    close = () => c.pool.end();
  });
  afterAll(async () => {
    if (db) await db.delete(exercises).where(inArray(exercises.sourceRef, [a.id, b.id]));
    await close?.();
  });

  it('creates, then a second run changes nothing; an admin edit is not overwritten', async () => {
    const first = await importCatalog(db, input([a, b]));
    expect(first.created).toEqual([`e2e-${run}-hammer-curls`, `e2e-${run}-reverse-curl`]);

    const hammer = (await rowOf(a.id))!;
    expect(hammer).toMatchObject({
      source: 'free-exercise-db',
      category: 'strength',
      level: 'beginner',
      equipment: ['dumbbells'],
      primaryMuscles: ['brachioradialis'],
      secondaryMuscles: ['biceps'],
      images: [`exercises/${hammer.slug}/0.webp`, `exercises/${hammer.slug}/1.webp`],
      bodyweightLoaded: false,
      repTolerance: 1,
    });
    const text = (locale: string) => hammer.translations.find((t) => t.locale === locale)!;
    expect(text('ru')).toMatchObject({
      name: 'Молотковые сгибания',
      technique: 'Встаньте прямо.\nСогните руки.',
      aliases: ['молотки'],
      status: 'machine',
    });
    expect(text('kk').status).toBe('machine');
    // English is the original: reviewed; the set's blank step is dropped.
    expect(text('en')).toMatchObject({
      name: a.name,
      technique: 'Stand up straight.\nCurl the weights.',
      status: 'reviewed',
    });

    const second = await importCatalog(db, input([a, b]));
    expect(second).toMatchObject({ created: [], updated: [], skipped: [] });

    // The admin edits the hammer curls (the admin repository's own write path).
    const repo = new DrizzleExerciseRepository(db);
    const { id: _id, source: _s, sourceRef: _r, ...draft } = (await repo.findShared(hammer.id))!;
    await new Promise((r) => setTimeout(r, 1100));
    await repo.replace(hammer.id, { ...draft, repTolerance: 0.8 });

    // The set changes both exercises: only the one nobody edited follows it.
    const third = await importCatalog(
      db,
      input([
        { ...a, level: 'expert' },
        { ...b, level: 'expert' },
      ]),
    );
    expect(third.skipped).toEqual([hammer.slug]);
    expect(third.updated).toEqual([`e2e-${run}-reverse-curl`]);
    expect(await rowOf(a.id)).toMatchObject({ repTolerance: 0.8, level: 'beginner' });
    expect(await rowOf(b.id)).toMatchObject({ level: 'expert' });

    const fourth = await importCatalog(
      db,
      input([
        { ...a, level: 'expert' },
        { ...b, level: 'expert' },
      ]),
    );
    expect(fourth).toMatchObject({ created: [], updated: [], skipped: [hammer.slug] });
  });

  it('refuses a set with an exercise nobody translated', async () => {
    const lonely = source(`E2E_${run}_Lonely`, 'Lonely');
    await expect(importCatalog(db, input([lonely]))).rejects.toThrow(/no translation/);
  });
});
