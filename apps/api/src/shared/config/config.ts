import { fileURLToPath } from 'node:url';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name} (see apps/api/.env.example)`);
  return value;
}

export interface AppConfig {
  databaseUrl: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  accessTtlSeconds: number;
  refreshTtlSeconds: number;
  port: number;
  webOrigin: string[];
  /** Served at /media (exercise images, task 024); apps/api/storage unless MEDIA_DIR says otherwise. */
  mediaDir: string;
  /** Open Food Facts (task 041): the API and the contact our User-Agent names. */
  openFoodFacts: { url: string; contact: string };
  /** Food in words (task 055): the model that reads a phrase; none — the basic reading only. */
  ai: { provider: AiProvider; apiKey: string; model: string | null };
}

export const AI_PROVIDERS = ['groq', 'openrouter', 'gemini', 'none'] as const;
export type AiProvider = (typeof AI_PROVIDERS)[number];

/** The provider named, if it is one and has a key; else none (the basic reading). */
function aiProvider(): AiProvider {
  const name = process.env.AI_PROVIDER ?? 'groq';
  const known = (AI_PROVIDERS as readonly string[]).includes(name);
  return known && process.env.AI_API_KEY ? (name as AiProvider) : 'none';
}

export function loadConfig(): AppConfig {
  return {
    databaseUrl: required('DATABASE_URL'),
    jwtAccessSecret: required('JWT_ACCESS_SECRET'),
    jwtRefreshSecret: required('JWT_REFRESH_SECRET'),
    accessTtlSeconds: 15 * 60,
    refreshTtlSeconds: 30 * 24 * 60 * 60,
    port: Number(process.env.PORT ?? 3000),
    webOrigin: (process.env.WEB_ORIGIN ?? 'http://localhost:5173').split(','),
    mediaDir: mediaDir(),
    openFoodFacts: {
      url: process.env.OFF_API_URL ?? 'https://world.openfoodfacts.org',
      contact: process.env.OFF_CONTACT ?? '',
    },
    ai: {
      provider: aiProvider(),
      apiKey: process.env.AI_API_KEY ?? '',
      model: process.env.AI_MODEL || null,
    },
  };
}

/** src/shared/config and dist/shared/config are both three levels under apps/api. */
export const mediaDir = () =>
  process.env.MEDIA_DIR ?? fileURLToPath(new URL('../../../storage', import.meta.url));

export const CONFIG = Symbol('CONFIG');
