// Removes what the old e2e runs left in a working database (task 060).
//
//   pnpm --filter @athletic/api db:clean-tests          only prints what would go
//   pnpm --filter @athletic/api db:clean-tests --yes    deletes it, in one transaction
//
// Only accounts on @example.com are ever touched: nothing else is selected, so a real address
// cannot be deleted by a typo. Their data goes with them through the foreign keys (`on delete
// cascade`). Test exercises, programs and foods that belong to nobody (an admin-made «… mvj9ogye»)
// are listed as well; one that is still referenced is reported and left alone.
//
// Take a backup first: pg_dump -U athletic -Fc athletic > athletic-before-clean.dump
import { sql } from 'drizzle-orm';
import { createDb } from '../shared/db/client.js';

const apply = process.argv.slice(2).includes('--yes');
const unknown = process.argv.slice(2).filter((a) => a !== '--yes');
if (unknown.length > 0) {
  console.error(`Unknown arguments: ${unknown.join(' ')}. The only flag is --yes.`);
  process.exit(1);
}

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const { db, pool } = createDb(url);

/** The one place that says whose account is a test one. */
const TEST_ACCOUNT = sql`lower(u.email) like '%@example.com'`;
/** «Тяга в кроссовере сидя mvj9ogye»: a Date.now() in base 36 glued to the name by tests. */
const TEST_NAME = sql`t.name ~ ' [a-z0-9]{7,9}$'`;

interface Account extends Record<string, unknown> {
  id: string;
  email: string;
  role: string;
  workouts: number;
  programs: number;
  meals: number;
}
interface Leftover extends Record<string, unknown> {
  id: string;
  name: string;
}

const database = new URL(url).pathname.slice(1);
console.log(`Database: ${database}${apply ? '' : '  (dry run, nothing is deleted)'}\n`);

const accounts = (
  await db.execute<Account>(sql`
    select u.id, u.email, u.role,
      (select count(*)::int from workouts w where w.user_id = u.id) as workouts,
      (select count(*)::int from user_programs p where p.user_id = u.id) as programs,
      (select count(*)::int from food_entries f where f.user_id = u.id) as meals
    from users u where ${TEST_ACCOUNT} order by u.email`)
).rows;

const e2e = accounts.filter((a) => a.email.toLowerCase().startsWith('e2e-'));
const others = accounts.filter((a) => !a.email.toLowerCase().startsWith('e2e-'));
const count = (list: Account[], key: 'workouts' | 'programs' | 'meals') =>
  list.reduce((sum, a) => sum + a[key], 0);

console.log(`Accounts on @example.com: ${accounts.length}`);
console.log(
  `  admins: ${accounts.filter((a) => a.role === 'admin').length}, ` +
    `workouts: ${count(accounts, 'workouts')}, programs: ${count(accounts, 'programs')}, ` +
    `diary entries: ${count(accounts, 'meals')}`,
);
console.log(
  `  e2e-*@example.com: ${e2e.length} (admins ${e2e.filter((a) => a.role === 'admin').length}, ` +
    `workouts ${count(e2e, 'workouts')})`,
);
console.log(`  the rest (${others.length}):`);
for (const a of others) {
  console.log(
    `    ${a.email.padEnd(46)} ${a.role.padEnd(5)} workouts ${a.workouts}, programs ${a.programs}, diary ${a.meals}`,
  );
}

const remaining = (
  await db.execute<{ email: string; role: string }>(sql`
    select u.email, u.role from users u where not (${TEST_ACCOUNT}) order by u.role desc, u.email`)
).rows;
console.log(`\nStays (${remaining.length} accounts, not on @example.com):`);
for (const r of remaining) console.log(`    ${r.email.padEnd(46)} ${r.role}`);
if (!remaining.some((r) => r.role === 'admin')) {
  console.log(
    '    No administrator remains. Give the role back: pnpm --filter @athletic/api user:role <email> admin',
  );
}

const exercises = (
  await db.execute<Leftover>(sql`
    select e.id, t.name from exercises e
    join exercise_translations t on t.exercise_id = e.id and t.locale = 'ru'
    where e.owner_id is null and e.imported_at is null and ${TEST_NAME} order by t.name`)
).rows;
const programs = (
  await db.execute<Leftover>(sql`
    select p.id, t.name from programs p
    join program_translations t on t.program_id = p.id and t.locale = 'ru'
    where p.owner_id is null and ${TEST_NAME} order by t.name`)
).rows;
const foods = (
  await db.execute<Leftover>(sql`
    select f.id, t.name from foods f
    join food_translations t on t.food_id = f.id and t.locale = 'ru'
    where f.owner_id is null and f.source = 'user' and ${TEST_NAME} order by t.name`)
).rows;

const printLeftovers = (title: string, list: Leftover[]) => {
  console.log(`\n${title}: ${list.length}`);
  for (const item of list) console.log(`    ${item.name}`);
};
printLeftovers('Test exercises without an owner', exercises);
printLeftovers('Test programs without an owner', programs);
printLeftovers('Test foods without an owner', foods);

if (!apply) {
  console.log('\nNothing was deleted. To delete the above: add --yes (after a pg_dump backup).');
  await pool.end();
  process.exit(0);
}

const skipped: string[] = [];
await db.transaction(async (tx) => {
  // The accounts first: their own programs, exercises, foods and logs go through the cascades.
  await tx.execute(sql`delete from users u where ${TEST_ACCOUNT}`);
  const tables = [
    { table: sql`exercises`, label: 'exercise', items: exercises },
    { table: sql`programs`, label: 'program', items: programs },
    { table: sql`foods`, label: 'food', items: foods },
  ];
  for (const { table, label, items } of tables) {
    for (const item of items) {
      // A savepoint per row: a row that is still referenced stays, the rest go.
      await tx.execute(sql`savepoint leftover`);
      try {
        await tx.execute(sql`delete from ${table} where id = ${item.id}`);
        await tx.execute(sql`release savepoint leftover`);
      } catch {
        await tx.execute(sql`rollback to savepoint leftover`);
        skipped.push(`${label} «${item.name}» is still referenced`);
      }
    }
  }
});

console.log(`\nDeleted: ${accounts.length} accounts with their data.`);
if (skipped.length > 0) {
  console.log('Left in place:');
  for (const line of skipped) console.log(`    ${line}`);
}
await pool.end();
