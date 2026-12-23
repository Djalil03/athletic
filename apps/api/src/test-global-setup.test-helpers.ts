import type { TestProject } from 'vitest/node';
import { prepareTestDatabase } from './shared/db/test-database.test-helpers.js';

/** Once per run, before any test: the test database (task 060). No database known — nothing to do. */
export async function setup(project: TestProject): Promise<void> {
  const url = project.config.env.DATABASE_URL;
  if (url) await prepareTestDatabase(url);
}
