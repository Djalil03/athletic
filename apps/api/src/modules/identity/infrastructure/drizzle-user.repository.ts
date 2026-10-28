import { Inject, Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { users } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import type { UserRepository } from '../domain/ports.js';
import type { Equipment } from '@athletic/core';
import type { NewUser, ProfilePatch, User } from '../domain/user.js';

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
}
