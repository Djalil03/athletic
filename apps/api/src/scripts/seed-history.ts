// pnpm --filter @athletic/api db:seed:history <email> [workouts=120]
// Development only: gives a user a long training history for the progress screen (task 003).
// Goes through the real use cases — StartProgram, LogWorkout, AddBodyMetric — so 1RMs, their
// history and the per-exercise results are what the app itself would have written. Sessions are
// dated back from today, one every 1–2 days; mostly done, some near misses and misses, readiness
// varies; after each block the wave review is decided by its recommendation (now and then left
// to close as keep). A finished programme is started again (keeping the 1RMs). Recreates the history: the
// user's workouts, programmes, 1RMs and body weight are wiped first, so a re-run after a rule
// change (task 009) gives data made by the current rules. Same email → same pattern (a seeded
// generator).
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { and, eq, gte, sql } from 'drizzle-orm';
import { buildAppModule } from '../app.js';
import { AddBodyMetric } from '../modules/training/application/add-body-metric.use-case.js';
import { Clock } from '../modules/training/application/clock.js';
import {
  DecideCycleReview,
  GetCycleReview,
} from '../modules/training/application/cycle-review.use-cases.js';
import { GetTodayPlan } from '../modules/training/application/get-today-plan.use-case.js';
import { LogWorkout } from '../modules/training/application/log-workout.use-case.js';
import { StartProgram } from '../modules/training/application/start-program.use-case.js';
import { loadConfig } from '../shared/config/config.js';
import type { Db } from '../shared/db/client.js';
import { DB } from '../shared/db/db.module.js';
import {
  bodyMetrics,
  exercises,
  oneRepMaxes,
  oneRepMaxHistory,
  programs,
  userPrograms,
  users,
  workouts,
} from '../shared/db/schema.js';

// Fake workouts in a real user's history are not undone by hand (task 059).
if (process.env.NODE_ENV === 'production') {
  console.error('db:seed:history makes a demo history and does not run with NODE_ENV=production');
  process.exit(1);
}

const [email, countArg] = process.argv.slice(2);
const count = Number(countArg ?? 120);
if (!email || !Number.isInteger(count) || count < 1 || count > 1000) {
  console.error('Usage: pnpm --filter @athletic/api db:seed:history <email> [workouts=120]');
  process.exit(1);
}

/** Mulberry32: a small seeded generator, so a re-run draws the same pattern. */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = random(
  [...email].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261),
);

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

const app = await NestFactory.createApplicationContext(buildAppModule(loadConfig()), {
  logger: ['error', 'warn'],
});
const db = app.get<Db>(DB);
const start = app.get(StartProgram);
const today = app.get(GetTodayPlan);
const log = app.get(LogWorkout);
const bodyMetric = app.get(AddBodyMetric);
const getReview = app.get(GetCycleReview);
const decideReview = app.get(DecideCycleReview);
// Client dates are checked against today (−2 / +1 days): the made-up history moves the clock
// to the day of each workout instead.
const clock = app.get(Clock);
let clockDay = '';
clock.utcToday = () => clockDay;

const user = await db.query.users.findFirst({
  where: sql`lower(${users.email}) = ${email.trim().toLowerCase()}`,
});
if (!user) {
  console.error(`User ${email} not found`);
  await app.close();
  process.exit(1);
}
const street = await db.query.programs.findFirst({ where: eq(programs.slug, 'streetlifting') });
if (!street) throw new Error('Run pnpm db:seed first: the streetlifting programme is missing');
const slugs = new Map(
  (await db.select({ id: exercises.id, slug: exercises.slug }).from(exercises)).map((e) => [
    e.slug,
    e.id,
  ]),
);

// Sessions every 1–2 days, ending yesterday.
const gaps = Array.from({ length: count }, () => (rnd() < 0.5 ? 1 : 2));
let day = gaps.reduce((a, b) => a + b, 0);
const firstDay = isoDay(daysAgo(day + 1));
clockDay = firstDay;
let bodyweight = 81 + rnd() * 2;

const startProgram = async (withOneRepMaxes: boolean) => {
  const startedAt = new Date();
  await start.execute(
    user.id,
    {
      programId: street.id,
      variant: 'strength',
      startedOn: clockDay,
      bodyweightKg: Math.round(bodyweight * 10) / 10,
      oneRepMaxes: withOneRepMaxes
        ? [
            { exerciseId: slugs.get('weighted-pull-up')!, set: { load: 30, reps: 4 } },
            { exerciseId: slugs.get('weighted-dip')!, set: { load: 45, reps: 4 } },
            { exerciseId: slugs.get('back-squat')!, set: { load: 90, reps: 5 } },
          ]
        : [],
    },
    'ru',
  );
  // The initial points belong at the start of the made-up history, not at "now".
  await db
    .update(oneRepMaxHistory)
    .set({ createdAt: new Date(`${firstDay}T08:00:00Z`) })
    .where(
      and(
        eq(oneRepMaxHistory.userId, user.id),
        eq(oneRepMaxHistory.source, 'initial'),
        gte(oneRepMaxHistory.createdAt, startedAt),
      ),
    );
};

// A fresh start: whatever older rules left behind goes (sets and results go with the workouts).
await db.transaction(async (tx) => {
  await tx.delete(workouts).where(eq(workouts.userId, user.id));
  await tx.delete(oneRepMaxHistory).where(eq(oneRepMaxHistory.userId, user.id));
  await tx.delete(oneRepMaxes).where(eq(oneRepMaxes.userId, user.id));
  await tx.delete(bodyMetrics).where(eq(bodyMetrics.userId, user.id));
  await tx.delete(userPrograms).where(eq(userPrograms.userId, user.id));
});
await startProgram(true);

let logged = 0;
for (const gap of gaps) {
  day -= gap;
  const performedOn = isoDay(daysAgo(day + 1));
  clockDay = performedOn;
  // After a block the athlete takes the recommendation (task 010), now and then keeps instead.
  const review = await getReview.execute(user.id, 'ru');
  if (review && rnd() < 0.85) {
    await decideReview.execute(
      user.id,
      review.exercises.map((e) => ({ exerciseId: e.exerciseId, increment: e.recommended })),
      'ru',
    );
  }
  let view = await today.execute(user.id, 'ru');
  if (!view) {
    await startProgram(false);
    view = (await today.execute(user.id, 'ru'))!;
  }

  // Body weight drifts down slowly; weighed about once a week.
  bodyweight += (rnd() - 0.6) * 0.4;
  if (rnd() < 0.2) await bodyMetric.execute(user.id, Math.round(bodyweight * 10) / 10, performedOn);

  const roll = rnd();
  const readiness = roll < 0.6 ? 'green' : roll < 0.9 ? 'orange' : 'red';
  await log.execute(
    user.id,
    {
      clientId: randomUUID(),
      userProgramId: view.userProgram.id,
      sessionId: view.plan.sessionId,
      readiness,
      performedOn,
      exercises: view.plan.exercises.map((p) => {
        const r = rnd() + (readiness === 'red' ? 0.15 : 0);
        // Mostly every rep; sometimes one short (near miss, 1RM stays); now and then a real miss
        // on a main lift. Not on light accessory sets: a miss there would drop the 1RM to what
        // the light sets show, which is not what the dev data is for.
        const short = r < 0.75 ? 0 : r < 0.95 || p.role !== 'main' ? 1 : 3;
        return {
          sessionExerciseId: p.sessionExerciseId,
          exerciseId: p.exercise.id,
          sets: Array.from({ length: p.sets }, (_, i) => ({
            load: p.prescribedLoad ?? 20,
            // An own slot has no reps: as last time, or 10.
            reps: Math.max(
              1,
              (p.repsMin ?? p.lastTime?.sets[i]?.reps ?? 10) - (i === p.sets - 1 ? short : 0),
            ),
          })),
        };
      }),
    },
    'ru',
  );
  logged++;
}

await app.close();
console.log(`${user.email}: ${logged} workouts from ${firstDay}`);
