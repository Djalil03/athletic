/**
 * End-to-end (task 059): SIGTERM while a request runs. In its own file — the signal goes to this
 * test process, and only one application may be listening for it. Needs DATABASE_URL.
 */
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { Request, Response } from 'express';
import type pg from 'pg';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { POOL } from './shared/db/db.module.js';
import { Drain } from './shared/health/drain.js';

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)('stop on SIGTERM (task 059)', () => {
  const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
  afterAll(() => exit.mockRestore());

  it('a running request is answered, the pool is closed, the process exits with 0', async () => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    const app = await createApp();
    app.getHttpAdapter().get('/api/test/slow', (_req: Request, res: Response) => {
      setTimeout(() => res.json({ done: true }), 1000);
    });
    await app.listen(0, '127.0.0.1');
    const { port } = (app.getHttpServer() as Server).address() as AddressInfo;
    const { pool } = app.get<{ pool: pg.Pool }>(POOL);

    const slow = fetch(`http://127.0.0.1:${String(port)}/api/test/slow`);
    await new Promise((resolve) => setTimeout(resolve, 200));
    process.emit('SIGTERM', 'SIGTERM');
    await vi.waitFor(() => expect(app.get(Drain).stopping).toBe(true));

    const res = await slow;
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ done: true });
    expect(res.headers.get('connection')).toBe('close');
    const answered = Date.now();

    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0), { timeout: 5000 });
    // Nothing keeps the stop waiting once the last answer is out.
    expect(Date.now() - answered).toBeLessThan(1000);
    expect(pool.ended).toBe(true);
    await expect(fetch(`http://127.0.0.1:${String(port)}/api/health/live`)).rejects.toThrow();
  });
});
