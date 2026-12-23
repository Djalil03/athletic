// The database the e2e tests use (task 060). They create users and admins with a password from
// the test code, so they never touch the database of `.env`, which `pnpm share` opens to the
// internet: they get their own, `athletic_test` on the same server unless TEST_DATABASE_URL says
// otherwise, made and brought up to date here.
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { createDb } from './client.js';

const SUFFIX = '_test';
const DEFAULT_NAME = `athletic${SUFFIX}`;

/** The name of the database in a connection URL. */
const nameOf = (url: string) => decodeURIComponent(new URL(url).pathname.slice(1));

/** TEST_DATABASE_URL, else athletic_test on the server of DATABASE_URL; null — no server known. */
export function testDatabaseUrl(env: Record<string, string | undefined> = process.env) {
  if (env.TEST_DATABASE_URL) return env.TEST_DATABASE_URL;
  if (!env.DATABASE_URL) return null;
  const url = new URL(env.DATABASE_URL);
  url.pathname = `/${DEFAULT_NAME}`;
  return url.toString();
}

/** The fuse: a name that does not end in `_test` stops the run before the first query. */
export function assertTestDatabase(url: string): string {
  const name = nameOf(url);
  if (!name.endsWith(SUFFIX) || !/^[a-z0-9_]+$/i.test(name))
    throw new Error(
      `The e2e tests write to the database they are given, and «${name}» is not a test database: ` +
        `its name must end with «${SUFFIX}» (TEST_DATABASE_URL, by default ${DEFAULT_NAME}). ` +
        'Nothing was run.',
    );
  return name;
}

/** Creates the database when it is not there; the server's own `postgres` database is the door. */
async function createIfMissing(url: string, name: string) {
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const found = await client.query('select 1 from pg_database where datname = $1', [name]);
    if (found.rowCount === 0) await client.query(`create database "${name}"`);
  } finally {
    await client.end();
  }
}

/** The database exists, has every migration and the seed (only what is missing is added). */
export async function prepareTestDatabase(url: string): Promise<void> {
  await createIfMissing(url, assertTestDatabase(url));
  const { db, pool } = createDb(url);
  try {
    await migrate(db, {
      migrationsFolder: fileURLToPath(new URL('../../../drizzle', import.meta.url)),
    });
  } finally {
    await pool.end();
  }
  // The seed and the import are scripts: they read DATABASE_URL when they are loaded and report on
  // the console. The programmes of the seed wait for the imported exercises, so it runs again.
  await runScript(url, './seed/index.js');
  if ((await exerciseCount(url)) < IMPORTED_AT_LEAST) {
    await runScript(url, './import-exercises.js');
    await runScript(url, './seed/index.js');
  }
}

/** The catalogue of free-exercise-db is in (task 024): the tests of search and translations need it. */
const IMPORTED_AT_LEAST = 500;

async function exerciseCount(url: string): Promise<number> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query<{ n: string }>('select count(*) as n from exercises');
    return Number(rows[0]?.n);
  } finally {
    await client.end();
  }
}

let runs = 0;
async function runScript(url: string, path: string): Promise<void> {
  const { DATABASE_URL } = process.env;
  const log = console.log;
  process.env.DATABASE_URL = url;
  console.log = () => undefined;
  try {
    // A new query each time: the script runs again instead of coming from the module cache.
    await import(`${path}?run=${String(++runs)}&lang.ts`);
  } finally {
    console.log = log;
    if (DATABASE_URL === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = DATABASE_URL;
  }
}
