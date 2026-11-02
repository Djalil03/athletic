import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { describe, expect, it } from 'vitest';
import { ConfigError, describeConfig, loadConfig } from './config.js';

/** apps/api/.env.example, as a deployer who copied it unchanged would have it. */
const example = parseEnv(readFileSync(new URL('../../../.env.example', import.meta.url), 'utf8'));

const good = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgres://athletic:s3cret-from-the-vault@db.internal:5432/athletic',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(40),
  WEB_ORIGIN: 'https://athletic.example.com, https://www.athletic.example.com',
  OFF_CONTACT: 'owner@athletic.example.com',
};

const problemsOf = (env: Record<string, string | undefined>) => {
  try {
    loadConfig(env);
    return [];
  } catch (error) {
    if (error instanceof ConfigError) return error.problems;
    throw error;
  }
};

describe('loadConfig (task 059)', () => {
  it('production with .env.example: every problem at once', () => {
    const problems = problemsOf({ ...example, NODE_ENV: 'production' });
    expect(problems).toEqual([
      'JWT_ACCESS_SECRET is shorter than 32 characters',
      'JWT_ACCESS_SECRET still contains «change-me»',
      'JWT_REFRESH_SECRET is shorter than 32 characters',
      'JWT_REFRESH_SECRET still contains «change-me»',
      'WEB_ORIGIN has addresses without https://: http://localhost:5173',
      'DATABASE_URL uses the example password «athletic»',
      'OFF_CONTACT is empty',
    ]);
    expect(() => loadConfig({ ...example, NODE_ENV: 'production' })).toThrow(
      /Configuration is not valid[\s\S]*- OFF_CONTACT is empty/,
    );
  });

  it('production with proper values starts; docs off unless API_DOCS=true', () => {
    const config = loadConfig(good);
    expect(config.env).toBe('production');
    expect(config.webOrigin).toEqual([
      'https://athletic.example.com',
      'https://www.athletic.example.com',
    ]);
    expect(config.apiDocs).toBe(false);
    expect(loadConfig({ ...good, API_DOCS: 'true' }).apiDocs).toBe(true);
  });

  it('production: the same secret twice, a missing variable, a password in percent-encoding', () => {
    expect(
      problemsOf({
        ...good,
        JWT_REFRESH_SECRET: good.JWT_ACCESS_SECRET,
        DATABASE_URL: 'postgres://u:%61thletic@db/athletic',
      }),
    ).toEqual([
      'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET are the same',
      'DATABASE_URL uses the example password «athletic»',
    ]);
    expect(problemsOf({ ...good, JWT_ACCESS_SECRET: undefined })).toEqual([
      'JWT_ACCESS_SECRET is not set (see apps/api/.env.example)',
    ]);
  });

  it('outside production: as before — the example works, docs are on', () => {
    const config = loadConfig({ ...example, NODE_ENV: 'development' });
    expect(config.apiDocs).toBe(true);
    expect(config.registrationCode).toBe('');
    expect(problemsOf({ NODE_ENV: 'test' })).toHaveLength(3);
  });

  it('TRUST_PROXY: loopback by default, booleans, hops and address lists', () => {
    expect(loadConfig(good).trustProxy).toBe('loopback');
    expect(loadConfig({ ...good, TRUST_PROXY: 'true' }).trustProxy).toBe(true);
    expect(loadConfig({ ...good, TRUST_PROXY: '2' }).trustProxy).toBe(2);
    expect(loadConfig({ ...good, TRUST_PROXY: '10.0.0.0/8, loopback' }).trustProxy).toBe(
      '10.0.0.0/8, loopback',
    );
  });

  it('the start-up line names no secret', () => {
    const line = describeConfig(loadConfig({ ...good, MEDIA_DIR: '/srv/media', AI_API_KEY: 'k' }));
    expect(line).toBe(
      'Athletic API: env production, port 3000, ai groq, media /srv/media, docs off',
    );
    expect(line).not.toContain('aaaa');
  });
});
