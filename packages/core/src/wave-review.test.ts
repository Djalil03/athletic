import { describe, expect, it } from 'vitest';
import {
  collectReviewFacts,
  DEFAULT_PROGRESSION_SETTINGS,
  lowerSuggestion,
  oneRepMaxForIncrement,
  planExercise,
  previousBlockLoad,
  recommendReview,
  selectReviewedSlots,
  topWeek,
  validateProgression,
  type ProgressionRule,
  type ReviewFacts,
  type ReviewSession,
} from './index';

const press = { bodyweightLoaded: false };
const pullUp = { bodyweightLoaded: true, repTolerance: 0.9 };
const strength: ProgressionRule = {
  type: 'repWave',
  sets: 3,
  weeks: [{ reps: [6, 8] }, { reps: [4, 5] }, { reps: [2, 3] }, { deload: true, percent: 0.6 }],
};
const legs: ProgressionRule = { type: 'straight', sets: 3, reps: 10 };
const wave = { type: 'waveReview' as const, increments: [2.5, 5] };

/** Same seed, same numbers: Mulberry32. */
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

// ---------------------------------------------------------------------------

describe('recommendReview', () => {
  const allDone: ReviewFacts = {
    sessionsPlanned: 3,
    sessionsLogged: 3,
    setsPlanned: 9,
    setsDone: 9,
    maxMissedReps: 0,
    loweredSessions: 0,
    readiness: { green: 3, orange: 0, red: 0 },
  };
  const rec = (patch: Partial<ReviewFacts>, method = wave) =>
    recommendReview({ ...allDone, ...patch }, method);

  it('all to plan, no red, at most one orange → the larger increment', () => {
    expect(rec({})).toEqual({ increment: 5, reason: 'allDone' });
    expect(rec({ readiness: { green: 2, orange: 1, red: 0 } })).toEqual({
      increment: 5,
      reason: 'allDone',
    });
  });

  it('two orange days or one red → the smaller one', () => {
    expect(rec({ readiness: { green: 1, orange: 2, red: 0 } })).toEqual({
      increment: 2.5,
      reason: 'tiredDays',
    });
    expect(rec({ readiness: { green: 2, orange: 0, red: 1 } })).toEqual({
      increment: 2.5,
      reason: 'tiredDays',
    });
    // Red 0 is no reason.
    expect(rec({ readiness: { green: 3, orange: 0, red: 0 } }).reason).toBe('allDone');
  });

  it('a near miss (up to 2 reps) → the smaller one; 3 reps → keep', () => {
    expect(rec({ maxMissedReps: 1, setsDone: 8 })).toEqual({ increment: 2.5, reason: 'nearMiss' });
    expect(rec({ maxMissedReps: 2, setsDone: 8 })).toEqual({ increment: 2.5, reason: 'nearMiss' });
    expect(rec({ maxMissedReps: 3, setsDone: 8 })).toEqual({ increment: 0, reason: 'miss' });
  });

  it('a lowered session → keep, even with every rep done', () => {
    expect(rec({ loweredSessions: 1 })).toEqual({ increment: 0, reason: 'lowered' });
  });

  it('a block not fully logged → at most the smaller one', () => {
    expect(rec({ sessionsLogged: 2, setsDone: 6 })).toEqual({
      increment: 2.5,
      reason: 'incomplete',
    });
  });

  it('checks in order: miss before lowered before incomplete before near miss before tired days', () => {
    expect(rec({ maxMissedReps: 4, loweredSessions: 1 }).reason).toBe('miss');
    expect(rec({ loweredSessions: 1, sessionsLogged: 2 }).reason).toBe('lowered');
    expect(rec({ sessionsLogged: 2, maxMissedReps: 1 }).reason).toBe('incomplete');
    expect(rec({ maxMissedReps: 1, readiness: { green: 0, orange: 0, red: 3 } }).reason).toBe(
      'nearMiss',
    );
  });

  it('a single increment is both the smaller and the larger one', () => {
    const one = { type: 'waveReview' as const, increments: [2.5] };
    expect(rec({}, one)).toEqual({ increment: 2.5, reason: 'allDone' });
    expect(rec({ maxMissedReps: 1 }, one)).toEqual({ increment: 2.5, reason: 'nearMiss' });
    expect(rec({ maxMissedReps: 3 }, one)).toEqual({ increment: 0, reason: 'miss' });
  });
});

// ---------------------------------------------------------------------------

describe('collectReviewFacts', () => {
  const week = (
    planned: ReviewSession['planned'],
    sets: { load: number; reps: number }[] | null,
    extra: Partial<ReviewSession> = {},
  ): ReviewSession => ({
    deload: false,
    modified: false,
    planned,
    logged: sets ? { readiness: 'green', sets } : null,
    ...extra,
  });
  const done = (load: number, reps: number, n = 3) =>
    Array.from({ length: n }, () => ({ load, reps }));

  it('counts sets to plan, the worst session, lowered sessions and readiness', () => {
    const facts = collectReviewFacts([
      week({ sets: 3, repsMin: 6, load: 20 }, done(20, 6)),
      // One rep short twice → 2 missed in this session.
      week({ sets: 3, repsMin: 4, load: 25 }, [
        { load: 25, reps: 4 },
        { load: 25, reps: 3 },
        { load: 25, reps: 3 },
      ]),
      // Lowered: every rep, but below the plan.
      {
        ...week({ sets: 3, repsMin: 2, load: 30 }, done(27.5, 3)),
        logged: { readiness: 'red', sets: done(27.5, 3) },
      },
    ]);
    expect(facts).toEqual({
      sessionsPlanned: 3,
      sessionsLogged: 3,
      setsPlanned: 9,
      setsDone: 4,
      maxMissedReps: 2,
      loweredSessions: 1,
      readiness: { green: 2, orange: 0, red: 1 },
    });
  });

  it('only the planned sets count: a 4th set over a plan of 3 is the athlete’s extra', () => {
    const plan = { sets: 3, repsMin: 6, load: 20 };
    const extra = [...done(20, 6), { load: 15, reps: 2 }];
    expect(collectReviewFacts([week(plan, extra)])).toEqual(
      collectReviewFacts([week(plan, done(20, 6))]),
    );
    expect(collectReviewFacts([week(plan, extra)])).toMatchObject({
      setsPlanned: 3,
      setsDone: 3,
      maxMissedReps: 0,
      // The light 4th set is not a lowered session either.
      loweredSessions: 0,
    });
  });

  it('a skipped session where the lift is not main does not change its facts (N4)', () => {
    const plan = { sets: 3, repsMin: 6, load: 20 };
    const pullUpWeeks = [0, 1, 2, 3].map(() => week(plan, done(20, 6)));
    // Arm day: pull-ups are an accessory there, and the day was skipped.
    const armSkipped = week({ sets: 2, repsMin: 10, load: 10 }, null, { role: 'accessory' });
    expect(collectReviewFacts([...pullUpWeeks, armSkipped])).toEqual(
      collectReviewFacts(pullUpWeeks),
    );
  });

  it('a skipped session where the lift is main is "not logged": pull-ups 3 of 4', () => {
    const plan = { sets: 3, repsMin: 6, load: 20 };
    const facts = collectReviewFacts([
      week(plan, done(20, 6)),
      week(plan, null),
      week(plan, done(20, 6)),
      week(plan, done(20, 6)),
    ]);
    expect(facts).toMatchObject({ sessionsPlanned: 4, sessionsLogged: 3 });
    expect(recommendReview(facts, wave)).toEqual({ increment: 2.5, reason: 'incomplete' });
  });

  it('leaves out the deload week and paused (modified) slots', () => {
    const facts = collectReviewFacts([
      week({ sets: 3, repsMin: 6, load: 20 }, done(20, 6)),
      week({ sets: 3, repsMin: 6, load: 12.5 }, done(5, 1), { deload: true }),
      week({ sets: 3, repsMin: 6, load: 15 }, done(10, 2), { modified: true }),
    ]);
    expect(facts).toMatchObject({
      sessionsPlanned: 1,
      setsPlanned: 3,
      setsDone: 3,
      maxMissedReps: 0,
    });
    expect(facts.loweredSessions).toBe(0);
  });

  it('missing sets count as 0 reps, a session not logged as not logged', () => {
    const facts = collectReviewFacts([
      week({ sets: 3, repsMin: 6, load: 20 }, done(20, 6, 1)),
      week({ sets: 3, repsMin: 6, load: 20 }, null),
    ]);
    expect(facts).toMatchObject({ sessionsPlanned: 2, sessionsLogged: 1, maxMissedReps: 12 });
  });

  it('with no planned weight (picked by the athlete) any load counts as to plan', () => {
    const facts = collectReviewFacts([week({ sets: 3, repsMin: 10, load: null }, done(40, 10))]);
    expect(facts).toMatchObject({ setsDone: 3, loweredSessions: 0 });
  });
});

// ---------------------------------------------------------------------------

describe('oneRepMaxForIncrement', () => {
  const plannedAt = (
    rule: ProgressionRule,
    oneRepMax: number,
    week: number,
    ctx = { exercise: press },
  ) => planExercise(rule, { block: 0, week }, { ...ctx, oneRepMax }).load;

  it('the heaviest week of the strength wave is the 2–3 one', () => {
    expect(topWeek(strength, 140, { exercise: press }).position).toEqual({ block: 0, week: 2 });
  });

  it('117,5 at the heaviest week → 122,5 after +5; the other weeks grow less', () => {
    // A 1RM at which the 2–3 week is planned at 117,5 kg.
    const p = topWeek(strength, 140, { exercise: press }).percent;
    const old = 117.5 / p;
    expect(plannedAt(strength, old, 2).totalLoad).toBe(117.5);

    const next = oneRepMaxForIncrement(strength, old, 5, { exercise: press });
    expect(plannedAt(strength, next, 2).totalLoad).toBe(122.5);
    for (const w of [0, 1]) {
      const grew = plannedAt(strength, next, w).totalLoad - plannedAt(strength, old, w).totalLoad;
      expect(grew).toBeGreaterThanOrEqual(0);
      expect(grew).toBeLessThanOrEqual(5);
    }
  });

  it('lands exactly on +increment for 20 random 1RMs: wave, straight, weighted pull-ups', () => {
    const rnd = random(8);
    const cases = [
      { rule: strength, ctx: { exercise: press } },
      { rule: legs, ctx: { exercise: press } },
      { rule: strength, ctx: { exercise: pullUp, bodyweight: 80 } },
    ];
    for (const { rule, ctx } of cases) {
      for (let i = 0; i < 20; i++) {
        const oneRepMax = Math.round((40 + rnd() * 210) * 10) / 10;
        for (const increment of [2.5, 5]) {
          const before = topWeek(rule, oneRepMax, ctx);
          const next = oneRepMaxForIncrement(rule, oneRepMax, increment, ctx);
          const after = planExercise(rule, before.position, { ...ctx, oneRepMax: next }).load;
          expect(after.totalLoad).toBeCloseTo(before.totalLoad + increment, 9);
          expect(Math.round(next * 10) / 10).toBe(next);
        }
      }
    }
  });

  it('straight: every week grows by the increment', () => {
    const next = oneRepMaxForIncrement(legs, 100, 2.5, { exercise: press });
    expect(plannedAt(legs, next, 0).totalLoad - plannedAt(legs, 100, 0).totalLoad).toBe(2.5);
  });

  it('weighted pull-ups: the added weight grows by the increment, body weight stays', () => {
    const ctx = { exercise: pullUp, bodyweight: 80 };
    const before = plannedAt(strength, 140, 2, ctx);
    const after = plannedAt(strength, oneRepMaxForIncrement(strength, 140, 5, ctx), 2, ctx);
    expect(after.prescribedLoad - before.prescribedLoad).toBe(5);
    expect(after.totalLoad - after.prescribedLoad).toBe(80);
  });

  it('0 keeps the 1RM', () => {
    expect(oneRepMaxForIncrement(strength, 133.7, 0, { exercise: press })).toBe(133.7);
  });
});

describe('previousBlockLoad', () => {
  it('plans the same week at the 1RM before the last increment', () => {
    const ctx = { exercise: pullUp, bodyweight: 80 };
    const load = previousBlockLoad(strength, 130, { block: 1, week: 0 }, ctx);
    expect(load).toBe(
      planExercise(strength, { block: 0, week: 0 }, { ...ctx, oneRepMax: 130 }).load.prescribedLoad,
    );
  });

  it('is null without a previous 1RM', () => {
    expect(
      previousBlockLoad(strength, null, { block: 0, week: 0 }, { exercise: press }),
    ).toBeNull();
  });
});

describe('lowerSuggestion', () => {
  it('3 reps at a 6–8 plan of 25 kg: the last block weight 22,5, or the plan −5 % = 23,75', () => {
    const base = { planned: 25, repsMin: 6, performedReps: 3 };
    expect(lowerSuggestion({ ...base, previousLoad: 22.5 })).toBe(22.5);
    expect(lowerSuggestion({ ...base, previousLoad: null })).toBe(23.75);
  });

  it('nothing for a near miss (up to 2 reps short)', () => {
    expect(
      lowerSuggestion({ planned: 25, repsMin: 6, performedReps: 4, previousLoad: 22.5 }),
    ).toBeNull();
  });

  it('a last-block weight that is not lower → the plan −5 %, rounded down to 1,25', () => {
    expect(lowerSuggestion({ planned: 30, repsMin: 6, performedReps: 2, previousLoad: 30 })).toBe(
      27.5,
    );
  });

  it('nothing to lower from an unweighted plan', () => {
    expect(
      lowerSuggestion({ planned: 0, repsMin: 6, performedReps: 1, previousLoad: null }),
    ).toBeNull();
  });
});

// ---------------------------------------------------------------------------

describe('validateProgression', () => {
  const variants = ['strength', 'volume'];
  const ok = { strength: wave, volume: { type: 'none' } };

  it('accepts a method per variant', () => {
    expect(validateProgression(ok, variants)).toEqual([]);
  });

  it('catches a missing variant, an extra one, empty increments and 3 kg', () => {
    expect(validateProgression({ strength: wave }, variants)).toEqual(['volume:missing_method']);
    expect(validateProgression({ ...ok, power: { type: 'none' } }, variants)).toEqual([
      'power:unknown_variant',
    ]);
    expect(
      validateProgression({ ...ok, strength: { type: 'waveReview', increments: [] } }, variants),
    ).toEqual(['strength.increments:empty']);
    expect(
      validateProgression(
        { ...ok, strength: { type: 'waveReview', increments: [2.5, 3] } },
        variants,
      ),
    ).toEqual(['strength.increments.1:not_a_multiple']);
  });

  it('catches order, non-positive values, unknown types and non-objects', () => {
    expect(
      validateProgression(
        { ...ok, strength: { type: 'waveReview', increments: [5, 2.5] } },
        variants,
      ),
    ).toEqual(['strength.increments:not_ascending']);
    expect(
      validateProgression({ ...ok, strength: { type: 'waveReview', increments: [0] } }, variants),
    ).toEqual(['strength.increments.0:not_positive']);
    expect(validateProgression({ ...ok, volume: { type: 'apre' } }, variants)).toEqual([
      'volume:unknown_type',
    ]);
    expect(validateProgression(null, variants)).toEqual([':not_an_object']);
  });
});

describe('DEFAULT_PROGRESSION_SETTINGS', () => {
  it('the default steps are a valid wave review', () => {
    const increments = [...DEFAULT_PROGRESSION_SETTINGS.increments];
    expect(validateProgression({ s: { type: 'waveReview', increments } }, ['s'])).toEqual([]);
  });
});

describe('selectReviewedSlots', () => {
  interface Slot {
    id: string;
    exercise: string;
    role: 'main' | 'accessory';
    paused?: boolean;
    noRule?: boolean;
  }
  const access = {
    isMain: (s: Slot) => s.role === 'main',
    hasModifiers: (s: Slot) => s.paused === true,
    hasRule: (s: Slot) => s.noRule !== true,
    exercise: (s: Slot) => s.exercise,
  };

  it('main slots without modifiers, the first of each exercise, in session order', () => {
    const sessions: Slot[][] = [
      [
        { id: 'a1', exercise: 'pull-up', role: 'main' },
        { id: 'a2', exercise: 'dip', role: 'accessory' },
        { id: 'a3', exercise: 'squat', role: 'main', paused: true },
      ],
      [
        { id: 'b1', exercise: 'dip', role: 'main' },
        { id: 'b2', exercise: 'pull-up', role: 'main' },
        { id: 'b3', exercise: 'bench', role: 'main', noRule: true },
      ],
    ];
    expect(selectReviewedSlots(sessions, access).map((s) => s.id)).toEqual(['a1', 'b1']);
  });

  it('a paused first slot does not hide a plain one of the same exercise later', () => {
    const sessions: Slot[][] = [
      [{ id: 'a1', exercise: 'squat', role: 'main', paused: true }],
      [{ id: 'b1', exercise: 'squat', role: 'main' }],
    ];
    expect(selectReviewedSlots(sessions, access).map((s) => s.id)).toEqual(['b1']);
  });
});
