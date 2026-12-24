import { Inject, Injectable } from '@nestjs/common';
import { desc, eq, sql } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { aiCounters, authAttempts, users } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import { LastAdminError, UserNotFoundError } from '../domain/errors.js';
import type { UserRepository } from '../domain/ports.js';
import type { Equipment } from '@athletic/core';
import type { NewUser, ProfilePatch, Role, User, UserSummary } from '../domain/user.js';

const toUser = (row: typeof users.$inferSelect): User => ({
  id: row.id,
  email: row.email,
  passwordHash: row.passwordHash,
  displayName: row.displayName,
  locale: row.locale,
  role: row.role,
  gymEquipment: (row.gymEquipment as Equipment[] | null) ?? null,
  dumbbellStep: row.dumbbellStep,
  waterGoalMl: row.waterGoalMl,
});

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

@Injectable()
export class DrizzleUserRepository implements UserRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.db.query.users.findFirst({
      where: sql`lower(${users.email}) = ${email}`,
    });
    return row ? toUser(row) : null;
  }

  async findById(id: Id): Promise<User | null> {
    const row = await this.db.query.users.findFirst({ where: eq(users.id, id) });
    return row ? toUser(row) : null;
  }

  async create(user: NewUser): Promise<User> {
    const [row] = await this.db.insert(users).values(user).returning();
    return toUser(row);
  }

  async updateProfile(id: Id, patch: ProfilePatch): Promise<User | null> {
    const [row] = await this.db.update(users).set(patch).where(eq(users.id, id)).returning();
    return row ? toUser(row) : null;
  }

  async setPassword(id: Id, passwordHash: string): Promise<void> {
    await this.db.update(users).set({ passwordHash }).where(eq(users.id, id));
  }

  async roleOf(id: Id): Promise<Role | null> {
    const row = await this.db.query.users.findFirst({
      where: eq(users.id, id),
      columns: { role: true },
    });
    return row?.role ?? null;
  }

  async list(
    q: string,
    limit: number,
    offset: number,
  ): Promise<{ items: UserSummary[]; more: boolean }> {
    // `%` and `_` of the query are letters, not wildcards.
    const like = `%${escapeLike(q.trim())}%`;
    const rows = await this.db
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(
        q.trim()
          ? sql`(${users.displayName} ilike ${like} or ${users.email} ilike ${like})`
          : undefined,
      )
      .orderBy(desc(users.createdAt), users.id)
      .limit(limit + 1)
      .offset(offset);
    return { items: rows.slice(0, limit), more: rows.length > limit };
  }

  async setRole(id: Id, role: Role): Promise<void> {
    await this.db.transaction(async (tx) => {
      // The administrators are locked while it is counted: two at once cannot both step down.
      const admins = await tx.execute<{ id: Id }>(
        sql`select id from users where role = 'admin' for update`,
      );
      const target = await tx.query.users.findFirst({
        where: eq(users.id, id),
        columns: { role: true },
      });
      if (!target) throw new UserNotFoundError();
      if (role === 'user' && target.role === 'admin' && admins.rows.length <= 1)
        throw new LastAdminError();
      await tx.update(users).set({ role }).where(eq(users.id, id));
    });
  }

  async deleteAccount(id: Id): Promise<void> {
    await this.db.transaction(async (tx) => {
      const admins = await tx.execute<{ id: Id }>(
        sql`select id from users where role = 'admin' for update`,
      );
      const user = await tx.query.users.findFirst({
        where: eq(users.id, id),
        columns: { role: true, email: true },
      });
      if (!user) throw new UserNotFoundError();
      if (user.role === 'admin' && admins.rows.length <= 1) throw new LastAdminError();
      // What is kept by a name and not by a foreign key goes too: the limits of the AI by the
      // user, the failed sign-ins by the address.
      await tx.delete(aiCounters).where(sql`${aiCounters.key} like ${`user:${id}:%`}`);
      await tx
        .delete(authAttempts)
        .where(sql`lower(${authAttempts.email}) = ${user.email.toLowerCase()}`);
      await tx.delete(users).where(eq(users.id, id));
    });
  }
}
