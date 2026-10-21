// pnpm --filter @athletic/api user:role <email> <user|admin>
// The role is carried in the access token, so it takes effect on the next token refresh (≤ 15 min).
import { sql } from 'drizzle-orm';
import { createDb } from '../shared/db/client.js';
import { roleEnum, users } from '../shared/db/schema.js';

type Role = (typeof roleEnum.enumValues)[number];
const isRole = (v: string | undefined): v is Role => roleEnum.enumValues.includes(v as Role);

const [email, role] = process.argv.slice(2);
if (!email || !isRole(role)) {
  console.error(
    `Usage: pnpm --filter @athletic/api user:role <email> <${roleEnum.enumValues.join('|')}>`,
  );
  process.exit(1);
}

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const { db, pool } = createDb(url);

const updated = await db
  .update(users)
  .set({ role })
  .where(sql`lower(${users.email}) = ${email.trim().toLowerCase()}`)
  .returning({ email: users.email });
await pool.end();

if (updated.length === 0) {
  console.error(`User ${email} not found`);
  process.exit(1);
}
console.log(`${updated[0].email}: role = ${role}`);
