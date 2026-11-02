import { fileURLToPath } from 'node:url';

export interface AppConfig {
  /** NODE_ENV; production turns on the start-up checks and turns off the API docs (task 059). */
  env: string;
  databaseUrl: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  accessTtlSeconds: number;
  refreshTtlSeconds: number;
  port: number;
  webOrigin: string[];
  /** Express `trust proxy`: req.ip and req.protocol from the proxy headers (task 059). */
  trustProxy: boolean | number | string;
  /** /api/docs; off in production unless API_DOCS=true. */
  apiDocs: boolean;
  /** Empty — registration is open; else it asks for this code (task 059). */
  registrationCode: string;
  /** Served at /media (exercise images, task 024); apps/api/storage unless MEDIA_DIR says otherwise. */
  mediaDir: string;
  /** Open Food Facts (task 041): the API and the contact our User-Agent names. */
  openFoodFacts: { url: string; contact: string };
  /** Food in words (task 055): the model that reads a phrase; none — the basic reading only. */
  ai: { provider: AiProvider; apiKey: string; model: string | null };
}

export const AI_PROVIDERS = ['groq', 'openrouter', 'gemini', 'none'] as const;
export type AiProvider = (typeof AI_PROVIDERS)[number];

type Env = Record<string, string | undefined>;

/** Everything wrong with the environment, listed at once (task 059). */
export class ConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(
      `Configuration is not valid (see docs/operations.md):\n${problems.map((p) => `  - ${p}`).join('\n')}`,
    );
    this.name = 'ConfigError';
  }
}

/** The provider named, if it is one and has a key; else none (the basic reading). */
function aiProvider(env: Env): AiProvider {
  const name = env.AI_PROVIDER ?? 'groq';
  const known = (AI_PROVIDERS as readonly string[]).includes(name);
  return known && env.AI_API_KEY ? (name as AiProvider) : 'none';
}

/** true / false, a number of hops, or addresses and subnets as Express takes them. */
function trustProxy(value: string): boolean | number | string {
  if (value === 'true' || value === 'false') return value === 'true';
  return /^\d+$/.test(value) ? Number(value) : value;
}

const MIN_SECRET = 32;

/** The checks NODE_ENV=production adds: no secret, origin or password left from the example. */
function productionProblems(config: AppConfig): string[] {
  const problems: string[] = [];
  for (const [name, value] of [
    ['JWT_ACCESS_SECRET', config.jwtAccessSecret],
    ['JWT_REFRESH_SECRET', config.jwtRefreshSecret],
  ] as const) {
    if (!value) continue;
    if (value.length < MIN_SECRET)
      problems.push(`${name} is shorter than ${String(MIN_SECRET)} characters`);
    if (value.includes('change-me')) problems.push(`${name} still contains «change-me»`);
  }
  if (config.jwtAccessSecret && config.jwtAccessSecret === config.jwtRefreshSecret)
    problems.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET are the same');
  const plain = config.webOrigin.filter((origin) => !origin.startsWith('https://'));
  if (plain.length > 0)
    problems.push(`WEB_ORIGIN has addresses without https://: ${plain.join(', ')}`);
  if (config.databaseUrl) {
    const url = URL.canParse(config.databaseUrl) ? new URL(config.databaseUrl) : null;
    if (!url) problems.push('DATABASE_URL is not a URL');
    else if (decodeURIComponent(url.password) === 'athletic')
      problems.push('DATABASE_URL uses the example password «athletic»');
  }
  if (!config.openFoodFacts.contact.trim()) problems.push('OFF_CONTACT is empty');
  return problems;
}

export function loadConfig(env: Env = process.env): AppConfig {
  const missing = ['DATABASE_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']
    .filter((name) => !env[name])
    .map((name) => `${name} is not set (see apps/api/.env.example)`);
  const production = env.NODE_ENV === 'production';
  const config: AppConfig = {
    env: env.NODE_ENV || 'development',
    databaseUrl: env.DATABASE_URL ?? '',
    jwtAccessSecret: env.JWT_ACCESS_SECRET ?? '',
    jwtRefreshSecret: env.JWT_REFRESH_SECRET ?? '',
    accessTtlSeconds: 15 * 60,
    refreshTtlSeconds: 30 * 24 * 60 * 60,
    port: Number(env.PORT ?? 3000),
    webOrigin: (env.WEB_ORIGIN ?? 'http://localhost:5173').split(',').map((o) => o.trim()),
    trustProxy: trustProxy(env.TRUST_PROXY || 'loopback'),
    apiDocs: production ? env.API_DOCS === 'true' : true,
    registrationCode: env.REGISTRATION_CODE ?? '',
    mediaDir: mediaDir(env),
    openFoodFacts: {
      url: env.OFF_API_URL ?? 'https://world.openfoodfacts.org',
      contact: env.OFF_CONTACT ?? '',
    },
    ai: {
      provider: aiProvider(env),
      apiKey: env.AI_API_KEY ?? '',
      model: env.AI_MODEL || null,
    },
  };
  const problems = [...missing, ...(production ? productionProblems(config) : [])];
  if (problems.length > 0) throw new ConfigError(problems);
  return config;
}

/** The start-up line of the log: what this process runs with, no secrets. */
export const describeConfig = (config: AppConfig) =>
  `Athletic API: env ${config.env}, port ${String(config.port)}, ai ${config.ai.provider}, ` +
  `media ${config.mediaDir}, docs ${config.apiDocs ? '/api/docs' : 'off'}`;

/** src/shared/config and dist/shared/config are both three levels under apps/api. */
export const mediaDir = (env: Env = process.env) =>
  env.MEDIA_DIR ?? fileURLToPath(new URL('../../../storage', import.meta.url));

export const CONFIG = Symbol('CONFIG');
