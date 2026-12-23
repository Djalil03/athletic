// pnpm --filter @athletic/api db:report:zero-loads
// Read-only (task 061): which real athletes have a 1RM or a slot weight that a set at 0 kg set —
// the old notebook saved a weight left empty as 0. It prints ids and dates, no addresses, and
// changes nothing: the owner decides what to correct. Accounts on @example.com are not listed.
import { LOADED_EQUIPMENT } from '@athletic/core';
import { sql } from 'drizzle-orm';
import { createDb } from '../shared/db/client.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const { db, pool } = createDb(url);

const loaded = sql`(${sql.raw(`array[${LOADED_EQUIPMENT.map((e) => `'${e}'`).join(', ')}]::text[]`)})`;
/** An exercise that needs a weight typed: loaded equipment, and not a pull-up or a dip. */
const needsWeight = sql`(e.equipment && ${loaded} and not e.bodyweight_loaded)`;
const realUser = sql`lower(u.email) not like '%@example.com'`;

interface Row extends Record<string, unknown> {
  user_id: string;
  exercise: string;
  value: number;
  workout_id: string | null;
  performed_on: string | null;
}

console.log(`Database: ${new URL(url).pathname.slice(1)} (read only)\n`);

const oneRepMaxes = (
  await db.execute<Row>(sql`
    select h.user_id, e.slug as exercise, h.value, h.workout_id, w.performed_on::text as performed_on
    from one_rep_max_history h
    join users u on u.id = h.user_id
    join exercises e on e.id = h.exercise_id
    join workouts w on w.id = h.workout_id
    where ${realUser} and ${needsWeight} and h.source = 'workout'
      and exists (select 1 from set_logs s where s.workout_id = h.workout_id
                  and s.exercise_id = h.exercise_id and s.kind = 'working')
      and not exists (select 1 from set_logs s where s.workout_id = h.workout_id
                  and s.exercise_id = h.exercise_id and s.kind = 'working' and s.load > 0)
    order by h.user_id, h.created_at`)
).rows;

const slotLoads = (
  await db.execute<Row>(sql`
    select up.user_id, e.slug as exercise, sl.load as value, sl.workout_id, w.performed_on::text as performed_on
    from user_slot_loads sl
    join user_programs up on up.id = sl.user_program_id
    join users u on u.id = up.user_id
    join exercises e on e.id = sl.exercise_id
    left join workouts w on w.id = sl.workout_id
    where ${realUser} and ${needsWeight} and sl.load <= 0
    order by up.user_id`)
).rows;

const print = (title: string, rows: Row[]) => {
  console.log(`${title}: ${rows.length}`);
  for (const r of rows)
    console.log(
      `  user ${r.user_id}  ${r.exercise}  value ${String(r.value)}  workout ${r.workout_id ?? '—'}  ${r.performed_on ?? ''}`,
    );
  console.log();
};
print('1RM set by sets at 0 kg (history points)', oneRepMaxes);
print('Slot weights of 0 kg (double / linear)', slotLoads);
console.log(
  `Athletes affected: ${new Set([...oneRepMaxes, ...slotLoads].map((r) => r.user_id)).size}. Nothing was changed.`,
);
await pool.end();
