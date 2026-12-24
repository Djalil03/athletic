import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import type { Db, DbOrTx } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { authAttempts } from '../../../shared/db/schema.js';
import { TooManyAttemptsError } from '../domain/errors.js';
import { ATTEMPT_LIMITS, type AttemptLimiter } from '../domain/ports.js';

/** Old rows go at most this often: a mark in the process is enough (as the AI limits, task 058). */
const CLEAN_EVERY_MS = 3_600_000;

/**
 * The attempts of the last 15 minutes, in the database (task 060), so every server process sees the
 * same. Everything from one IP is counted under one advisory lock: parallel guesses wait for each
 * other, so a burst cannot get past the limit. The lock is held for the count and the insert only,
 * not for the (slow) password check.
 */
@Injectable()
export class DrizzleAttemptLimiter implements AttemptLimiter {
  private cleanedAt = 0;

  constructor(@Inject(DB) private readonly db: Db) {}

  async signInStarted(email: string, ip: string): Promise<void> {
    await this.cleanUp();
    const wait = await this.db.transaction(async (tx) => {
      await this.lock(tx, ip);
      const pair = await this.secondsLeft(tx, ATTEMPT_LIMITS.perPair, { kind: 'login', email, ip });
      const all = await this.secondsLeft(tx, ATTEMPT_LIMITS.perIp, { kind: 'login', ip });
      const blocked = [pair, all].filter((s) => s !== null);
      if (blocked.length > 0) return Math.max(...blocked);
      await tx.insert(authAttempts).values({ kind: 'login', email, ip });
      return null;
    });
    if (wait !== null) throw new TooManyAttemptsError(wait);
  }

  async signedIn(email: string, ip: string): Promise<void> {
    await this.db
      .delete(authAttempts)
      .where(
        and(eq(authAttempts.kind, 'login'), eq(authAttempts.email, email), eq(authAttempts.ip, ip)),
      );
  }

  async inviteChecked(ip: string): Promise<void> {
    const wait = await this.db.transaction(async (tx) => {
      await this.lock(tx, ip);
      return this.secondsLeft(tx, ATTEMPT_LIMITS.perIp, { kind: 'invite', ip });
    });
    if (wait !== null) throw new TooManyAttemptsError(wait);
  }

  async inviteWrong(ip: string): Promise<void> {
    await this.db.insert(authAttempts).values({ kind: 'invite', email: '', ip });
  }

  async resetChecked(ip: string): Promise<void> {
    const wait = await this.db.transaction(async (tx) => {
      await this.lock(tx, ip);
      return this.secondsLeft(tx, ATTEMPT_LIMITS.perIp, { kind: 'reset', ip });
    });
    if (wait !== null) throw new TooManyAttemptsError(wait);
  }

  async resetWrong(ip: string): Promise<void> {
    await this.db.insert(authAttempts).values({ kind: 'reset', email: '', ip });
  }

  private async lock(tx: DbOrTx, ip: string) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`auth:${ip}`}, 0))`);
  }

  /**
   * null while fewer than `limit` attempts of this kind (and pair, if given) are in the window;
   * else the seconds until enough of them are old for the next one to pass.
   */
  private async secondsLeft(
    tx: DbOrTx,
    limit: number,
    where: { kind: 'login' | 'invite' | 'reset'; ip: string; email?: string },
  ): Promise<number | null> {
    const email = where.email === undefined ? sql`` : sql` and email = ${where.email}`;
    const { rows } = await tx.execute<{ left: number }>(sql`
      select extract(epoch from created_at + make_interval(secs => ${ATTEMPT_LIMITS.windowSeconds}) - now())::float8 as left
      from auth_attempts
      where kind = ${where.kind} and ip = ${where.ip}${email}
        and created_at > now() - make_interval(secs => ${ATTEMPT_LIMITS.windowSeconds})
      order by created_at desc
      limit ${limit}`);
    // The newest `limit` attempts: the oldest of them is the one whose end lets the next in.
    const oldest = rows.at(-1);
    return rows.length < limit || !oldest ? null : Math.max(1, Math.ceil(Number(oldest.left)));
  }

  private async cleanUp() {
    if (Date.now() - this.cleanedAt < CLEAN_EVERY_MS) return;
    this.cleanedAt = Date.now();
    await this.db
      .delete(authAttempts)
      .where(sql`${authAttempts.createdAt} < now() - interval '1 day'`);
  }
}
