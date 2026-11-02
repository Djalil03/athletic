/**
 * End-to-end (task 059): health checks, readiness following the database, the API behind a proxy,
 * the docs switch. Needs a migrated database (DATABASE_URL); skipped otherwise.
 */
import { createServer, connect, type Server, type Socket } from 'node:net';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import type { Request, Response } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp, setupDocs } from './app.js';
import { loadConfig, type AppConfig } from './shared/config/config.js';
import { Drain } from './shared/health/drain.js';

const hasDb = Boolean(process.env.DATABASE_URL);

/**
 * A TCP hop in front of Postgres: `down` closes it like a stopped database, `hang` accepts and
 * never answers, `up` forwards again on the same port.
 */
function databaseHop(target: URL) {
  const sockets = new Set<Socket>();
  const track = (socket: Socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => socket.destroy());
  };
  let hang = false;
  let port = 0;
  const server: Server = createServer((client) => {
    track(client);
    if (hang) return;
    const upstream = connect(Number(target.port || 5432), target.hostname);
    track(upstream);
    client.pipe(upstream).pipe(client);
    client.on('close', () => upstream.destroy());
    upstream.on('close', () => client.destroy());
  });
  const listen = () =>
    new Promise<void>((resolve) => server.listen(port, '127.0.0.1', () => resolve()));
  const cut = () => sockets.forEach((s) => s.destroy());
  return {
    async start() {
      await listen();
      port = (server.address() as AddressInfo).port;
      const url = new URL(target);
      url.hostname = '127.0.0.1';
      url.port = String(port);
      return url.toString();
    },
    async down() {
      cut();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
    async up() {
      hang = false;
      cut();
      if (!server.listening) await listen();
    },
    hang() {
      hang = true;
      cut();
    },
    stop: () => new Promise<void>((resolve) => (cut(), server.close(() => resolve()))),
  };
}

const timed = async <T>(work: () => Promise<T>) => {
  const started = Date.now();
  const result = await work();
  return { result, ms: Date.now() - started };
};

describe.skipIf(!hasDb)('production readiness (task 059)', () => {
  let base: AppConfig;
  beforeAll(() => {
    process.env.JWT_ACCESS_SECRET ??= 'test-access';
    process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
    base = loadConfig();
  });

  describe('health', () => {
    let app: INestApplication;
    let http: ReturnType<typeof request>;
    beforeAll(async () => {
      app = await createApp(base);
      await app.init();
      http = request(app.getHttpServer());
    });
    afterAll(() => app?.close());

    it('live, ready and the old /health answer without a token', async () => {
      await http.get('/api/health/live').expect(200, { status: 'ok' });
      await http.get('/api/health/ready').expect(200, { status: 'ok', db: 'ok' });
      await http.get('/api/health').expect(200, { ok: true });
    });

    it('while stopping, ready is 503 and live is still 200', async () => {
      const drain = app.get(Drain);
      drain.stopping = true;
      try {
        await http.get('/api/health/ready').expect(503, { status: 'stopping' });
        await http.get('/api/health/live').expect(200);
      } finally {
        drain.stopping = false;
      }
    });
  });

  describe('ready follows the database', () => {
    let app: INestApplication;
    let http: ReturnType<typeof request>;
    let hop: ReturnType<typeof databaseHop>;
    beforeAll(async () => {
      hop = databaseHop(new URL(base.databaseUrl));
      app = await createApp({ ...base, databaseUrl: await hop.start() });
      await app.init();
      http = request(app.getHttpServer());
    });
    afterAll(async () => {
      await hop.up();
      await app?.close();
      await hop.stop();
    });

    it('database stopped → 503 in ≤ 3 s; started again → 200 without a restart', async () => {
      await http.get('/api/health/ready').expect(200);

      await hop.down();
      const down = await timed(() => http.get('/api/health/ready'));
      expect(down.result.status).toBe(503);
      expect(down.result.body).toEqual({ status: 'error', db: 'down' });
      expect(down.ms).toBeLessThanOrEqual(3000);
      await http.get('/api/health/live').expect(200);

      await hop.up();
      await http.get('/api/health/ready').expect(200, { status: 'ok', db: 'ok' });
    });

    it('a database that accepts and never answers → 503 after the 2 s timeout', async () => {
      hop.hang();
      const hung = await timed(() => http.get('/api/health/ready'));
      expect(hung.result.status).toBe(503);
      expect(hung.ms).toBeGreaterThanOrEqual(1900);
      expect(hung.ms).toBeLessThanOrEqual(3000);
      await hop.up();
      await http.get('/api/health/ready').expect(200);
    });
  });

  describe('behind a proxy', () => {
    const appWith = async (env: Record<string, string>) => {
      const app = await createApp(loadConfig({ ...process.env, ...env }));
      app.getHttpAdapter().get('/api/test/ip', (req: Request, res: Response) => {
        res.json({ ip: req.ip, protocol: req.protocol });
      });
      await app.init();
      return app;
    };

    it('TRUST_PROXY=loopback: req.ip and req.protocol come from X-Forwarded-*', async () => {
      const app = await appWith({ TRUST_PROXY: 'loopback' });
      try {
        await request(app.getHttpServer())
          .get('/api/test/ip')
          .set({ 'x-forwarded-for': '203.0.113.7', 'x-forwarded-proto': 'https' })
          .expect(200, { ip: '203.0.113.7', protocol: 'https' });
      } finally {
        await app.close();
      }
    });

    it('TRUST_PROXY=false: the headers are ignored', async () => {
      const app = await appWith({ TRUST_PROXY: 'false' });
      try {
        const res = await request(app.getHttpServer())
          .get('/api/test/ip')
          .set({ 'x-forwarded-for': '203.0.113.7', 'x-forwarded-proto': 'https' })
          .expect(200);
        expect(res.body.ip).not.toBe('203.0.113.7');
        expect(res.body.protocol).toBe('http');
      } finally {
        await app.close();
      }
    });
  });

  describe('API docs', () => {
    const docsStatus = async (apiDocs: boolean) => {
      const config = { ...base, env: 'production', apiDocs };
      const app = await createApp(config);
      setupDocs(app, config);
      await app.init();
      try {
        return (await request(app.getHttpServer()).get('/api/docs')).status;
      } finally {
        await app.close();
      }
    };

    it('production: /api/docs is 404; with API_DOCS=true it opens', async () => {
      expect(await docsStatus(false)).toBe(404);
      expect(await docsStatus(true)).toBe(200);
    });
  });
});
