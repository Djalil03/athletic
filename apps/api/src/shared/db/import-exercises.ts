// pnpm --filter @athletic/api db:import:exercises — the free-exercise-db catalogue (task 024).
// Run after db:migrate and db:seed (our 20 exercises must exist to be matched); safe to re-run.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { mediaDir } from '../config/config.js';
import { createDb } from './client.js';
import {
  SOURCE_COMMIT,
  SOURCE_URL,
  slugOf,
  type SourceExercise,
} from './seed/catalog/free-exercise-db.js';
import { importCatalog, importedCount, type TranslationFile } from './seed/catalog/import.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

/** The translations live in the repository next to this script's source (src and dist alike). */
const catalogDir = fileURLToPath(new URL('../../../src/shared/db/seed/catalog/', import.meta.url));
const readJson = async <T>(path: string) => JSON.parse(await readFile(path, 'utf8')) as T;

async function download(path: string): Promise<Buffer> {
  const res = await fetch(`${SOURCE_URL}/${path}`);
  if (!res.ok) throw new Error(`${res.status} for ${path}`);
  return Buffer.from(await res.arrayBuffer());
}

/** exercises.json of the pinned commit, kept in the temp folder between runs. */
async function sourceSet(): Promise<SourceExercise[]> {
  const cached = join(tmpdir(), `athletic-free-exercise-db-${SOURCE_COMMIT}.json`);
  if (!existsSync(cached)) await writeFile(cached, await download('dist/exercises.json'));
  return readJson<SourceExercise[]>(cached);
}

const media = mediaDir();
const jpgCache = join(tmpdir(), `athletic-free-exercise-db-${SOURCE_COMMIT}-images`);
const cachedJpg = (image: string) => join(jpgCache, image.replace(/[\\/]/g, '__'));
let converted = 0;

/** All source pictures, 16 at a time, into the temp folder: the import then only converts. */
async function prefetch(set: SourceExercise[]) {
  await mkdir(jpgCache, { recursive: true });
  const queue = set.flatMap((e) => e.images).filter((image) => !existsSync(cachedJpg(image)));
  const worker = async () => {
    for (let image = queue.pop(); image; image = queue.pop())
      await writeFile(cachedJpg(image), await download(`exercises/${image}`));
  };
  await Promise.all(Array.from({ length: 16 }, worker));
}

/** WebP, at most 640 px wide, quality 75; files already there are kept as they are. */
async function images(e: SourceExercise, slug: string): Promise<string[]> {
  const out: string[] = [];
  for (const [i, image] of e.images.entries()) {
    const path = `exercises/${slug}/${String(i)}.webp`;
    const file = join(media, path);
    if (!existsSync(file)) {
      const jpg = existsSync(cachedJpg(image))
        ? await readFile(cachedJpg(image))
        : await download(`exercises/${image}`);
      await mkdir(join(media, 'exercises', slug), { recursive: true });
      await sharp(jpg)
        .resize({ width: 640, withoutEnlargement: true })
        .webp({ quality: 75 })
        .toFile(file);
      converted++;
    }
    out.push(path);
  }
  return out;
}

const { db, pool } = createDb(url);
const started = Date.now();
const set = await sourceSet();
// Only the first run downloads; later ones find every picture converted already.
const someMissing = set.some((e) =>
  e.images.some(
    (_, i) => !existsSync(join(media, 'exercises', slugOf(e.name), `${String(i)}.webp`)),
  ),
);
if (someMissing) await prefetch(set);
const report = await importCatalog(db, {
  source: set,
  ru: await readJson<TranslationFile>(join(catalogDir, 'ru.json')),
  kk: await readJson<TranslationFile>(join(catalogDir, 'kk.json')),
  images,
});
for (const slug of report.skipped)
  console.log(`skipped (edited in the admin area after the import): ${slug}`);
console.log(
  `free-exercise-db@${SOURCE_COMMIT.slice(0, 7)}: ${String(report.created.length)} created, ` +
    `${String(report.updated.length)} updated, ${String(report.unchanged)} unchanged, ` +
    `${String(report.skipped.length)} skipped; ${String(converted)} images converted; ` +
    `${String(await importedCount(db))} exercises from the set in ${String(Math.round((Date.now() - started) / 1000))} s`,
);
await pool.end();
