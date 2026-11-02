import { Catch, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { DrizzleQueryError } from 'drizzle-orm';

/**
 * A failed query as the log may keep it: the SQL and the database's message, not the parameters —
 * they carry what users typed (food in words, e-mails, hashes), task 059.
 */
export function withoutParams(error: unknown): unknown {
  if (!(error instanceof DrizzleQueryError)) return error;
  const cause = error.cause instanceof Error ? error.cause.message : String(error.cause);
  const safe = new Error(`Failed query: ${error.query}\ncause: ${cause}`);
  const frames = (error.stack ?? '').split('\n').filter((line) => line.startsWith('    at '));
  safe.stack = [`Error: ${safe.message}`, ...frames].join('\n');
  return safe;
}

/** Errors no other filter caught: the usual 500, logged without query parameters. */
@Catch()
export class UnhandledErrorFilter extends BaseExceptionFilter {
  override catch(error: unknown, host: ArgumentsHost): void {
    super.catch(withoutParams(error), host);
  }
}
