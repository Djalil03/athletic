import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { users } from '../../../shared/db/schema.js';
import type { RoleLookup } from '../../../shared/http/auth.js';

/** The role as the database has it now: the admin routes do not wait for a token to expire (064). */
@Injectable()
export class DrizzleRoleLookup implements RoleLookup {
  constructor(@Inject(DB) private readonly db: Db) {}

  async roleOf(userId: string) {
    const row = await this.db.query.users.findFirst({
      where: eq(users.id, userId),
      columns: { role: true },
    });
    return row?.role ?? null;
  }
}
