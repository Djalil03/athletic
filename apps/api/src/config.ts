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
  };
}

export const CONFIG = Symbol('CONFIG');
