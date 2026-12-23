import { realpathSync } from 'node:fs';
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';
import { testDatabaseUrl } from './src/shared/db/test-database.test-helpers.js';

// The e2e tests get their own database, never the one of .env (task 060): globalSetup makes it
// and checks its name, the workers see it as DATABASE_URL.
const database = testDatabaseUrl();

// Windows: a cwd spelled «c:\…» instead of «C:\…» makes the same package two modules (their URLs
// differ in case), so Nest's `instanceof HttpException` fails and every 4xx answers 500. The root is
// the path as the disk spells it.
const root = realpathSync.native(process.cwd());

// SWC keeps decorator metadata, which Nest's dependency injection needs.
export default defineConfig({
  root,
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['src/**/*.test.ts'],
    testTimeout: 20000,
    hookTimeout: 30000,
    globalSetup: ['./src/test-global-setup.test-helpers.ts'],
    env: database ? { DATABASE_URL: database } : {},
  },
});
