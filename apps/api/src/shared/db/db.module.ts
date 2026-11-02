import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import type pg from 'pg';
import { CONFIG, type AppConfig } from '../config/config.js';
import { createDb } from './client.js';

export const DB = Symbol('DB');
export const POOL = Symbol('POOL');

@Global()
@Module({
  providers: [
    {
      provide: POOL,
      inject: [CONFIG],
      useFactory: (config: AppConfig) => createDb(config.databaseUrl),
    },
    { provide: DB, inject: [POOL], useFactory: (handle: ReturnType<typeof createDb>) => handle.db },
  ],
  exports: [DB],
})
export class DbModule implements OnApplicationShutdown {
  constructor(@Inject(POOL) private readonly handle: { pool: pg.Pool }) {}

  async onApplicationShutdown(): Promise<void> {
    await this.handle.pool.end();
  }
}
