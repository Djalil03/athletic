// pnpm --filter @athletic/api db:import:off [file] — Open Food Facts products of Kazakhstan and
// Russia (task 041, SPEC nutrition 6). The export (CSV or JSONL, gzip) is read as a stream; it
// is downloaded to <file> (by default the temp folder) only when the file is not there yet.
// Safe to re-run: updates by barcode, leaves the products edited in the admin area alone.
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { rename } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import { createGunzip } from 'node:zlib';
import {
  offProduct,
  type OffProduct,
  type OffRejection,
} from '../modules/nutrition/domain/off-product.js';
import { DrizzleFoodRepository } from '../modules/nutrition/infrastructure/drizzle-food.repository.js';
import { createDb } from '../shared/db/client.js';

const EXPORT_URL = 'https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz';
const COUNTRIES = { kz: 'en:kazakhstan', ru: 'en:russia' } as const;
const BATCH = 1000;
const SAMPLE = 20;

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const file = process.argv[2] ?? join(tmpdir(), 'athletic-off-products.csv.gz');

if (!existsSync(file)) {
  console.log(`downloading ${EXPORT_URL} → ${file}`);
  const res = await fetch(EXPORT_URL);
  if (!res.ok || !res.body) throw new Error(`${String(res.status)} for ${EXPORT_URL}`);
  await pipeline(
    Readable.fromWeb(res.body as ReadableStream<Uint8Array>),
    createWriteStream(`${file}.part`),
  );
  await rename(`${file}.part`, file);
}

const lines = createInterface({
  input: createReadStream(file).pipe(createGunzip()),
  crlfDelay: Infinity,
});

/** The fields of a line: the CSV is tab-separated with a header; JSONL nests the nutrients. */
type Fields = (key: string) => unknown;
let header: Map<string, number> | null = null;
const jsonl = /\.jsonl(\.gz)?$/.test(file);
function fieldsOf(line: string): Fields | null {
  if (jsonl) {
    const p = JSON.parse(line) as Record<string, unknown> & {
      nutriments?: Record<string, unknown>;
    };
    return (key) => p[key] ?? p.nutriments?.[key];
  }
  const cells = line.split('\t');
  if (!header) {
    header = new Map(cells.map((name, i) => [name, i]));
    return null;
  }
  const index = header;
  return (key) => {
    const i = index.get(key);
    return i === undefined ? undefined : cells[i];
  };
}
const countriesOf = (f: Fields): string[] => {
  const v = f('countries_tags');
  return Array.isArray(v) ? (v as string[]) : typeof v === 'string' ? v.split(',') : [];
};

const { db, pool } = createDb(url);
const foods = new DrizzleFoodRepository(db);
const at = new Date();
const started = Date.now();
const count = {
  lines: 0,
  kz: 0,
  ru: 0,
  accepted: { kz: 0, ru: 0 },
  rejected: { no_nutrients: 0, no_name: 0, no_barcode: 0, invalid: 0 } as Record<
    OffRejection,
    number
  >,
  saved: { inserted: 0, updated: 0, kept: 0 },
};
let peakRss = 0;
const sample: string[] = [];
let batch: OffProduct[] = [];

async function flush() {
  const saved = await foods.saveOff(batch, at);
  count.saved.inserted += saved.inserted;
  count.saved.updated += saved.updated;
  count.saved.kept += saved.kept;
  batch = [];
  peakRss = Math.max(peakRss, process.memoryUsage().rss);
}

let accepted = 0;
const tick = () => {
  if (++count.lines % 500_000 === 0)
    console.log(`… ${String(count.lines)} lines, ${String(accepted)} of ours with nutrients`);
};

for await (const line of lines) {
  if (!line) continue;
  // Almost every line is of another country: a substring check before splitting 200 columns.
  if ((header || jsonl) && !line.includes(COUNTRIES.ru) && !line.includes(COUNTRIES.kz)) {
    tick();
    continue;
  }
  const f = fieldsOf(line);
  if (!f) continue;
  tick();
  const countries = countriesOf(f);
  const kz = countries.includes(COUNTRIES.kz);
  const ru = countries.includes(COUNTRIES.ru);
  if (!kz && !ru) continue;
  if (kz) count.kz++;
  if (ru) count.ru++;
  const product = offProduct(f);
  if (typeof product === 'string') {
    count.rejected[product]++;
    continue;
  }
  if (kz) count.accepted.kz++;
  if (ru) count.accepted.ru++;
  // A uniform sample of the accepted names (reservoir sampling).
  accepted++;
  if (sample.length < SAMPLE) sample.push(product.names.ru);
  else {
    const i = Math.floor(Math.random() * accepted);
    if (i < SAMPLE) sample[i] = product.names.ru;
  }
  batch.push(product);
  if (batch.length >= BATCH) await flush();
}
await flush();
await pool.end();

const mb = (bytes: number) => `${String(Math.round(bytes / 1024 / 1024))} MB`;
console.log(`
lines: ${String(count.lines)}
accepted: ${String(accepted)}
Kazakhstan: ${String(count.kz)} (with nutrients: ${String(count.accepted.kz)})
Russia: ${String(count.ru)} (with nutrients: ${String(count.accepted.ru)})
left out: ${JSON.stringify(count.rejected)}
saved: ${JSON.stringify(count.saved)}
peak memory: ${mb(peakRss)}, ${String(Math.round((Date.now() - started) / 1000))} s
sample:
${sample.map((name) => `  ${name}`).join('\n')}`);
