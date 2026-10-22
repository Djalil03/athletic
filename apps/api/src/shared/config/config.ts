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
  };
}

/** src/shared/config and dist/shared/config are both three levels under apps/api. */
export const mediaDir = () =>
  process.env.MEDIA_DIR ?? fileURLToPath(new URL('../../../storage', import.meta.url));

export const CONFIG = Symbol('CONFIG');
