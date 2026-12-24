import { kcalMismatch } from '@athletic/core';
import { and, eq, isNull } from 'drizzle-orm';
import { createDb } from '../client.js';
import {
  exercises,
  exerciseTranslations,
  foods,
  foodTranslations,
  programs,
  programSessions,
  programTranslations,
  sessionExercises,
  sessionTranslations,
} from '../schema.js';
import { SEED_EXERCISES } from './exercises.js';
import { SEED_ALIASES, SEED_FORM_PAIRS } from './foods/aliases.js';
import { SEED_FOODS } from './foods/index.js';
import { CATALOG_V1 } from './catalog-v1.js';
import { STREETLIFTING, type SeedProgram } from './streetlifting.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const { db, pool } = createDb(url);

// Exercises: added when missing, never overwritten — once the admin area exists, the database
// is the source of truth (repTolerance, names, …). Safe to re-run.
let added = 0;
const ids = new Map<string, string>();
for (const e of SEED_EXERCISES) {
  const values = {
    slug: e.slug,
    equipment: e.equipment,
    primaryMuscles: e.primary,
    secondaryMuscles: e.secondary ?? [],
    movements: e.movements,
    bodyweightLoaded: e.bodyweightLoaded ?? false,
    repTolerance: e.repTolerance ?? 1,
    mechanic: e.mechanic,
  };
  const [inserted] = await db
    .insert(exercises)
    .values(values)
    .onConflictDoNothing({ target: exercises.slug })
    .returning({ id: exercises.id });
  if (inserted) added++;
  const row =
    inserted ??
    (await db.query.exercises.findFirst({
      where: eq(exercises.slug, e.slug),
      columns: { id: true },
    }))!;
  ids.set(e.slug, row.id);
  // Rows seeded before task 048 had no mechanic; one set in the admin area stays.
  await db
    .update(exercises)
    .set({ mechanic: e.mechanic })
    .where(and(eq(exercises.id, row.id), isNull(exercises.mechanic)));
  // A language already there (edited in the admin area) is left as it is.
  for (const [locale, name, status] of [
    ['ru', e.ru, 'reviewed'],
    ['en', e.en, 'reviewed'],
    ['kk', e.kk, 'machine'],
  ] as const) {
    await db
      .insert(exerciseTranslations)
      .values({ exerciseId: row.id, locale, name, status })
      .onConflictDoNothing();
  }
}
console.log(`exercises: ${ids.size} (${added} added)`);

/**
 * A programme is created once and then belongs to the admin area: an existing slug is skipped,
 * whatever the owner changed in it. Exercises are found by slug in the whole shared catalogue;
 * one missing (catalogue v1 needs the imported set, task 024) skips the programme with a note.
 */
async function seedProgram(p: SeedProgram, catalogue: ReadonlyMap<string, string>) {
  const existing = await db.query.programs.findFirst({ where: eq(programs.slug, p.slug) });
  if (existing) {
    console.log(`program ${p.slug}: already exists, skipped`);
    return;
  }
  const missing = [
    ...new Set(
      p.sessions.flatMap((s) =>
        s.exercises.flatMap((e) => [e.exercise, ...(e.alternatives ?? [])]),
      ),
    ),
  ].filter((slug) => !catalogue.has(slug));
  if (missing.length) {
    console.log(
      `program ${p.slug}: skipped, no exercises ${missing.join(', ')} — run db:import:exercises, then db:seed again`,
    );
    return;
  }
  const id = (slug: string) => catalogue.get(slug)!;
  await db.transaction(async (tx) => {
    const [program] = await tx
      .insert(programs)
      .values({
        slug: p.slug,
        tier: p.tier,
        sport: p.sport,
        variants: p.variants,
        weeksPerBlock: p.weeksPerBlock,
        blocks: p.blocks,
        progression: p.progression,
        ...p.meta,
      })
      .returning({ id: programs.id });
    await tx
      .insert(programTranslations)
      .values([
        { programId: program.id, locale: 'ru', ...p.ru },
        { programId: program.id, locale: 'en', ...p.en },
        ...(p.kk ? [{ programId: program.id, locale: 'kk' as const, ...p.kk }] : []),
      ]);
    for (const [position, s] of p.sessions.entries()) {
      const [session] = await tx
        .insert(programSessions)
        .values({ programId: program.id, position, key: s.key })
        .returning({ id: programSessions.id });
      await tx
        .insert(sessionTranslations)
        .values([
          { sessionId: session.id, locale: 'ru', name: s.ru },
          { sessionId: session.id, locale: 'en', name: s.en },
          ...(s.kk ? [{ sessionId: session.id, locale: 'kk' as const, name: s.kk }] : []),
        ]);
      await tx.insert(sessionExercises).values(
        s.exercises.map((e, i) => ({
          sessionId: session.id,
          position: i,
          role: e.role ?? 'main',
          exerciseId: id(e.exercise),
          alternativeIds: (e.alternatives ?? []).map(id),
          groupId: e.groupId ?? null,
          rules: e.rules,
          modifiers: e.modifiers ?? null,
        })),
      );
    }
  });
  console.log(`program ${p.slug}: created`);
}

const catalogue = new Map(
  (
    await db
      .select({ slug: exercises.slug, id: exercises.id })
      .from(exercises)
      .where(isNull(exercises.ownerId))
  ).map((r) => [r.slug, r.id]),
);
await seedProgram(STREETLIFTING, catalogue);
// Catalogue v1 (task 034): unpublished, the owner publishes them in the admin area.
for (const p of CATALOG_V1) await seedProgram(p, catalogue);
// Foods and dishes of our own base (task 040): like the exercises, added when missing and never
// overwritten — the admin area (045) edits them. Macros that do not add up are only a warning.
let foodsAdded = 0;
for (const f of SEED_FOODS) {
  if (kcalMismatch(f))
    console.warn(`food ${f.slug}: macros do not add up to ${String(f.kcal)} kcal`);
  const [inserted] = await db
    .insert(foods)
    .values({
      slug: f.slug,
      type: f.type,
      source: 'athletic',
      kcal: f.kcal,
      protein: f.protein,
      fat: f.fat,
      carbs: f.carbs,
      measures: f.measures,
    })
    .onConflictDoNothing({ target: foods.slug })
    .returning({ id: foods.id });
  if (!inserted) continue;
  foodsAdded++;
  await db.insert(foodTranslations).values([
    { foodId: inserted.id, locale: 'ru', name: f.ru, aliases: f.aliases, status: 'reviewed' },
    { foodId: inserted.id, locale: 'en', name: f.en, status: 'reviewed' },
    { foodId: inserted.id, locale: 'kk', name: f.kk, status: 'machine' },
  ]);
}
console.log(`foods: ${String(SEED_FOODS.length)} (${String(foodsAdded)} added)`);

// What people call them (task 058): aliases are only added — none is removed, the names stay. A
// Kazakh translation read through in the admin area (status reviewed) is left as it is.
const norm = (s: string) => s.trim().toLocaleLowerCase('ru').replace(/ё/g, 'е');
let aliasesAdded = 0;
for (const a of SEED_ALIASES) {
  const food = await db.query.foods.findFirst({
    where: and(eq(foods.slug, a.slug), isNull(foods.ownerId)),
    columns: { id: true },
    with: { translations: true },
  });
  if (!food) {
    console.warn(`aliases: no food ${a.slug}`);
    continue;
  }
  for (const [locale, words] of [
    ['ru', a.ru],
    ['kk', a.kk],
    ['en', a.en ?? []],
  ] as const) {
    const t = food.translations.find((x) => x.locale === locale);
    if (!t || (locale === 'kk' && t.status === 'reviewed')) continue;
    const known = new Set([t.name, ...t.aliases].map(norm));
    const missing = words.filter((w) => !known.has(norm(w)));
    if (missing.length === 0) continue;
    aliasesAdded += missing.length;
    await db
      .update(foodTranslations)
      .set({ aliases: [...t.aliases, ...missing] })
      .where(and(eq(foodTranslations.foodId, food.id), eq(foodTranslations.locale, locale)));
  }
}
console.log(`food aliases: ${String(aliasesAdded)} added`);

// Dry ↔ cooked (task 065): each of a pair points at the other; only where none is set yet.
let pairsSet = 0;
for (const [dry, cooked] of SEED_FORM_PAIRS) {
  const [d, c] = await Promise.all(
    [dry, cooked].map((slug) =>
      db.query.foods.findFirst({
        where: and(eq(foods.slug, slug), isNull(foods.ownerId)),
        columns: { id: true, form: true },
      }),
    ),
  );
  if (!d || !c) {
    console.warn(`form pair: no food ${!d ? dry : cooked}`);
    continue;
  }
  if (d.form === null) {
    await db.update(foods).set({ form: 'dry', counterpartId: c.id }).where(eq(foods.id, d.id));
    pairsSet++;
  }
  if (c.form === null) {
    await db.update(foods).set({ form: 'cooked', counterpartId: d.id }).where(eq(foods.id, c.id));
    pairsSet++;
  }
}
console.log(`food form pairs: ${String(pairsSet)} set`);

await pool.end();
