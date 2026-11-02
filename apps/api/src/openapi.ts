// Writes openapi.json without starting the server. Web (orval) and Flutter (openapi-generator)
// generate their typed clients from this file.
import { writeFileSync } from 'node:fs';
import { buildOpenApi, createApp } from './app.js';
import { mediaDir } from './shared/config/config.js';

const app = await createApp({
  env: 'development',
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://unused@localhost/unused',
  jwtAccessSecret: 'openapi',
  jwtRefreshSecret: 'openapi',
  accessTtlSeconds: 900,
  refreshTtlSeconds: 2592000,
  port: 0,
  webOrigin: [],
  trustProxy: 'loopback',
  apiDocs: false,
  registrationCode: '',
  mediaDir: mediaDir(),
  openFoodFacts: { url: 'http://unused', contact: '' },
  ai: { provider: 'none', apiKey: '', model: null },
});
const doc = buildOpenApi(app);
writeFileSync('openapi.json', JSON.stringify(doc, null, 2) + '\n');
await app.close();
console.log('openapi.json written');
