import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { refreshTokens } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import type { RefreshTokenRepository } from '../domain/ports.js';

@Injectable()
export class DrizzleRefreshTokenRepository implements RefreshTokenRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async reserve(userId: Id, expiresAt: Date): Promise<Id> {
    const [row] = await this.db
      .insert(refreshTokens)
      .values({ userId, tokenHash: 'pending', expiresAt })
      .returning({ id: refreshTokens.id });
    return row.id;
  }

  async setHash(id: Id, tokenHash: string): Promise<void> {
    await this.db.update(refreshTokens).set({ tokenHash }).where(eq(refreshTokens.id, id));
  }

  async consume(id: Id, tokenHash: string): Promise<Id | null> {
    const [row] = await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshTokens.id, id),
          eq(refreshTokens.tokenHash, tokenHash),
          isNull(refreshTokens.revokedAt),
          sql`${refreshTokens.expiresAt} > now()`,
        ),
      )
      .returning();
    return row ? row.userId : null;
  }

  async revoke(id: Id): Promise<void> {
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.id, id), isNull(refreshTokens.revokedAt)));
  }

  async revokeAll(userId: Id): Promise<void> {
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
  }
}
