import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDb } from './client.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

/** apps/api/drizzle, found from this file (src or dist), so it runs from any folder (task 059). */
const migrationsFolder = fileURLToPath(new URL('../../../drizzle', import.meta.url));

const { db, pool } = createDb(url);
await migrate(db, { migrationsFolder });
await pool.end();
console.log('Migrations applied');
