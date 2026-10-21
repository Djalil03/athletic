import { eq } from 'drizzle-orm';
import { createDb } from '../client.js';
import {
  exercises,
  exerciseTranslations,
  programs,
  programSessions,
  programTranslations,
  sessionExercises,
  sessionTranslations,
} from '../schema.js';
import { SEED_EXERCISES } from './exercises.js';
import { STREETLIFTING, type SeedProgram } from './streetlifting.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const { db, pool } = createDb(url);

// Exercises: upsert by slug, translations replaced (safe to re-run).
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
  };
  const [row] = await db
    .insert(exercises)
    .values(values)
    .onConflictDoUpdate({ target: exercises.slug, set: values })
    .returning({ id: exercises.id });
  ids.set(e.slug, row.id);
  for (const [locale, name] of [
    ['ru', e.ru],
    ['en', e.en],
  ] as const) {
    await db
      .insert(exerciseTranslations)
      .values({ exerciseId: row.id, locale, name })
      .onConflictDoUpdate({
        target: [exerciseTranslations.exerciseId, exerciseTranslations.locale],
        set: { name },
      });
  }
}
console.log(`exercises: ${ids.size}`);

async function seedProgram(p: SeedProgram) {
  const existing = await db.query.programs.findFirst({ where: eq(programs.slug, p.slug) });
  if (existing) {
    console.log(`program ${p.slug}: already exists, skipped`);
    return;
  }
  const id = (slug: string) => {
    const v = ids.get(slug);
    if (!v) throw new Error(`unknown exercise ${slug}`);
    return v;
  };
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
      })
      .returning({ id: programs.id });
    await tx.insert(programTranslations).values([
      { programId: program.id, locale: 'ru', ...p.ru },
      { programId: program.id, locale: 'en', ...p.en },
    ]);
    for (const [position, s] of p.sessions.entries()) {
      const [session] = await tx
        .insert(programSessions)
        .values({ programId: program.id, position, key: s.key })
        .returning({ id: programSessions.id });
      await tx.insert(sessionTranslations).values([
        { sessionId: session.id, locale: 'ru', name: s.ru },
        { sessionId: session.id, locale: 'en', name: s.en },
      ]);
      await tx.insert(sessionExercises).values(
        s.exercises.map((e, i) => ({
          sessionId: session.id,
          position: i,
          role: e.role ?? 'main',
          exerciseId: id(e.exercise),
          alternativeIds: (e.alternatives ?? []).map(id),
          rules: e.rules,
          modifiers: e.modifiers ?? null,
        })),
      );
    }
  });
  console.log(`program ${p.slug}: created`);
}

await seedProgram(STREETLIFTING);
await pool.end();
