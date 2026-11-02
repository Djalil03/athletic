import type { Server } from 'node:http';
import {
  Injectable,
  type BeforeApplicationShutdown,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { NextFunction, Request, Response } from 'express';

/** How long a stop waits for the requests already running (task 059). */
export const DRAIN_MS = 10_000;

/**
 * The stop after SIGTERM / SIGINT: readiness answers 503 from the first moment, Nest closes the
 * listener and waits for the running requests, then the pool closes (DbModule). Requests still
 * running after DRAIN_MS lose their connections, so the stop never hangs.
 */
@Injectable()
export class Drain implements BeforeApplicationShutdown, OnApplicationShutdown {
  stopping = false;
  private force?: NodeJS.Timeout;

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  beforeApplicationShutdown(): void {
    this.stopping = true;
    const server = this.adapterHost.httpAdapter?.getHttpServer() as Server | undefined;
    this.force = setTimeout(() => server?.closeAllConnections(), DRAIN_MS);
    this.force.unref();
  }

  onApplicationShutdown(): void {
    clearTimeout(this.force);
  }

  /**
   * Answers written while stopping close their connection — also those of requests that began
   * before the signal — so idle keep-alive connections do not hold the stop.
   */
  readonly closeConnections = (_req: Request, res: Response, next: NextFunction): void => {
    const writeHead = res.writeHead.bind(res) as (...args: unknown[]) => Response;
    res.writeHead = ((...args: unknown[]) => {
      if (this.stopping && !res.headersSent) res.setHeader('Connection', 'close');
      return writeHead(...args);
    }) as Response['writeHead'];
    next();
  };
}
