import { and, eq, inArray, isNotNull, or } from 'drizzle-orm';
import type { Db } from '../../client.js';
import { exercises, exerciseTranslations } from '../../schema.js';
import { fieldsOf, OURS, slugOf, type SourceExercise } from './free-exercise-db.js';

/** One language of the agent's translation files (ru.json, kk.json), by the set's id. */
export interface SourceTranslation {
  name: string;
  technique: string[];
  aliases?: string[];
}
export type TranslationFile = Record<string, SourceTranslation>;

export interface ImportInput {
  source: SourceExercise[];
  ru: TranslationFile;
  kk: TranslationFile;
  /** The exercise's image paths under /media, downloaded and converted if needed. */
  images: (e: SourceExercise, slug: string) => Promise<string[]>;
}

export interface ImportReport {
  created: string[];
  updated: string[];
  unchanged: number;
  /** Edited in the admin area after the last import: left as they are. */
  skipped: string[];
}

type Locale = 'ru' | 'kk' | 'en';
interface Text {
  locale: Locale;
  name: string;
  technique: string | null;
  aliases: string[];
  status: 'machine' | 'reviewed';
}

/** Technique as stored: a step per line; the set has a few blank steps. */
const steps = (lines: string[]) => {
  const kept = lines.map((l) => l.trim()).filter(Boolean);
  return kept.length ? kept.join('\n') : null;
};
/** Stable JSON for comparing what is stored with what the import would write. */
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const byLocale = (rows: Text[]) => [...rows].sort((x, y) => x.locale.localeCompare(y.locale));

/** Edited after the import wrote it (a second of slack for clock rounding). */
const editedSinceImport = (row: { importedAt: Date | null; updatedAt: Date }) =>
  row.importedAt !== null && row.updatedAt.getTime() - row.importedAt.getTime() > 1000;

/**
 * Brings the catalogue in line with the set (task 024): creates what is missing, updates what the
 * set or the translations changed, leaves alone what an admin edited after the import. Our own
 * exercises matched with the set (I1) only get its images, category, level and, where they have
 * none, its technique. A second run with the same data changes nothing.
 */
export async function importCatalog(db: Db, input: ImportInput): Promise<ImportReport> {
  const report: ImportReport = { created: [], updated: [], unchanged: 0, skipped: [] };
  const missing = input.source.filter((e) => !input.ru[e.id] || !input.kk[e.id]);
  if (missing.length) throw new Error(`no translation for: ${missing.map((e) => e.id).join(', ')}`);

  const oursBySource = new Map(Object.entries(OURS).map(([slug, ref]) => [ref, slug]));
  const rows = await db.query.exercises.findMany({
    where: or(
      inArray(
        exercises.sourceRef,
        input.source.map((e) => e.id),
      ),
      inArray(exercises.slug, Object.keys(OURS)),
    ),
    with: { translations: true },
  });
  const bySource = new Map(rows.filter((r) => r.sourceRef).map((r) => [r.sourceRef!, r]));
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const taken = new Set(
    (await db.select({ slug: exercises.slug }).from(exercises)).map((r) => r.slug),
  );

  for (const e of input.source) {
    const ours = oursBySource.get(e.id);
    const row = ours ? bySlug.get(ours) : bySource.get(e.id);
    if (row && editedSinceImport(row)) {
      report.skipped.push(row.slug);
      continue;
    }
    const fields = fieldsOf(e);
    const now = new Date();

    if (ours) {
      // Our exercise: names, movements, body weight and repTolerance stay ours (I1).
      if (!row) continue; // not seeded on this database
      const images = await input.images(e, row.slug);
      const patch = {
        sourceRef: e.id,
        images,
        category: fields.category,
        level: fields.level,
      };
      const current = {
        sourceRef: row.sourceRef,
        images: row.images,
        category: row.category,
        level: row.level,
      };
      const techniques: Text[] = (['ru', 'en'] as const).flatMap((locale) => {
        const t = row.translations.find((x) => x.locale === locale);
        const text = steps(locale === 'ru' ? input.ru[e.id].technique : e.instructions);
        return t && !t.technique && text ? [{ ...t, technique: text }] : [];
      });
      if (same(patch, current) && techniques.length === 0) {
        report.unchanged++;
        continue;
      }
      await db.transaction(async (tx) => {
        await tx
          .update(exercises)
          .set({ ...patch, importedAt: now, updatedAt: now })
          .where(eq(exercises.id, row.id));
        for (const t of techniques)
          await tx
            .update(exerciseTranslations)
            .set({ technique: t.technique })
            .where(
              and(
                eq(exerciseTranslations.exerciseId, row.id),
                eq(exerciseTranslations.locale, t.locale),
              ),
            );
      });
      report.updated.push(row.slug);
      continue;
    }

    const texts: Text[] = byLocale([
      {
        locale: 'en',
        name: e.name,
        technique: steps(e.instructions),
        aliases: [],
        status: 'reviewed',
      },
      ...(['ru', 'kk'] as const).map((locale): Text => ({
        locale,
        name: input[locale][e.id].name.trim(),
        technique: steps(input[locale][e.id].technique),
        aliases: [...new Set((input[locale][e.id].aliases ?? []).map((a) => a.trim()))].filter(
          Boolean,
        ),
        status: 'machine',
      })),
    ]);

    if (!row) {
      let slug = slugOf(e.name);
      for (let n = 2; taken.has(slug); n++) slug = `${slugOf(e.name)}-${String(n)}`;
      taken.add(slug);
      const images = await input.images(e, slug);
      await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(exercises)
          .values({
            slug,
            ...fields,
            movements: [],
            repTolerance: 1,
            images,
            source: 'free-exercise-db',
            sourceRef: e.id,
            importedAt: now,
            updatedAt: now,
          })
          .returning({ id: exercises.id });
        await tx
          .insert(exerciseTranslations)
          .values(texts.map((t) => ({ ...t, exerciseId: created.id })));
      });
      report.created.push(slug);
      continue;
    }

    const images = await input.images(e, row.slug);
    const desired = { ...fields, images };
    const current = {
      equipment: row.equipment,
      primaryMuscles: row.primaryMuscles,
      secondaryMuscles: row.secondaryMuscles,
      category: row.category,
      level: row.level,
      mechanic: row.mechanic,
      force: row.force,
      bodyweightLoaded: row.bodyweightLoaded,
      reviewPriority: row.reviewPriority,
      images: row.images,
    };
    const stored = byLocale(
      row.translations.map((t) => ({
        locale: t.locale,
        name: t.name,
        technique: t.technique,
        aliases: t.aliases,
        status: t.status,
      })),
    );
    if (same(desired, current) && same(texts, stored)) {
      report.unchanged++;
      continue;
    }
    await db.transaction(async (tx) => {
      await tx
        .update(exercises)
        .set({ ...desired, importedAt: now, updatedAt: now })
        .where(eq(exercises.id, row.id));
      await tx.delete(exerciseTranslations).where(eq(exerciseTranslations.exerciseId, row.id));
      await tx
        .insert(exerciseTranslations)
        .values(texts.map((t) => ({ ...t, exerciseId: row.id })));
    });
    report.updated.push(row.slug);
  }
  return report;
}

/** How many exercises came from the set (for the log). */
export const importedCount = async (db: Db) =>
  (await db.select({ id: exercises.id }).from(exercises).where(isNotNull(exercises.sourceRef)))
    .length;
