/**
 * "Итог волны" (task 008, SPEC progression-wave-review): after the last session of a block the
 * app gathers the facts of each main lift, recommends an increment and, once the athlete
 * confirms, finds the 1RM that adds exactly that to the heaviest week of the wave.
 */
import { DEFAULT_LOAD_SETTINGS, roundToStep } from './load';
import {
  planExercise,
  weeksPerBlock,
  type CyclePosition,
  type PlanContext,
  type ProgressionRule,
} from './progression';
import type { ProgressionMethod } from './progression-method';

type Readiness = 'green' | 'orange' | 'red';

// ---------------------------------------------------------------------------
// Facts
// ---------------------------------------------------------------------------

/** One planned session of the lift in the block, as the review sees it. */
export interface ReviewSession {
  /**
   * The lift's role in this session (default main). Only sessions where it is main count: a
   * skipped session where it is an accessory, or absent, says nothing about it (SPEC notebook N4).
   */
  role?: 'main' | 'accessory';
  /** Deload week: not part of the review. */
  deload: boolean;
  /** The slot has modifiers (a pause): its sets say nothing about the wave, left out. */
  modified: boolean;
  planned: {
    sets: number;
    repsMin: number;
    /** Prescribed load (added weight for pull-ups / dips); null = picked by the athlete. */
    load: number | null;
  };
  /** Null when the session was not logged, was skipped or the lift was left out of it. */
  logged: {
    readiness: Readiness;
    /** Weight on the bar / belt × reps, as done. */
    sets: { load: number; reps: number }[];
  } | null;
}

export interface ReviewFacts {
  sessionsPlanned: number;
  sessionsLogged: number;
  setsPlanned: number;
  /** Sets with reps ≥ the lower bound and load ≥ the plan. */
  setsDone: number;
  /** Most reps short of the lower bound in one session (missing sets count as 0 reps). */
  maxMissedReps: number;
  /** Sessions with at least one set below the planned weight. */
  loweredSessions: number;
  readiness: Record<Readiness, number>;
}

/**
 * The facts of one lift over a block, without the deload week, paused (modified) slots and
 * sessions where it is not main. Only the planned sets count: sets beyond the plan are the
 * athlete's extra and do not change the facts (SPEC notebook T2).
 */
export function collectReviewFacts(sessions: readonly ReviewSession[]): ReviewFacts {
  const facts: ReviewFacts = {
    sessionsPlanned: 0,
    sessionsLogged: 0,
    setsPlanned: 0,
    setsDone: 0,
    maxMissedReps: 0,
    loweredSessions: 0,
    readiness: { green: 0, orange: 0, red: 0 },
  };
  for (const s of sessions) {
    if (s.deload || s.modified || (s.role ?? 'main') !== 'main') continue;
    facts.sessionsPlanned++;
    facts.setsPlanned += s.planned.sets;
    if (!s.logged) continue;
    facts.sessionsLogged++;
    facts.readiness[s.logged.readiness]++;

    const { repsMin, load } = s.planned;
    const done = s.logged.sets.slice(0, s.planned.sets);
    facts.setsDone += done.filter(
      (d) => d.reps >= repsMin && (load === null || d.load >= load),
    ).length;
    let missed = 0;
    for (let i = 0; i < s.planned.sets; i++) missed += Math.max(0, repsMin - (done[i]?.reps ?? 0));
    facts.maxMissedReps = Math.max(facts.maxMissedReps, missed);
    if (load !== null && done.some((d) => d.load < load)) facts.loweredSessions++;
  }
  return facts;
}

// ---------------------------------------------------------------------------
// Recommendation
// ---------------------------------------------------------------------------

export interface WaveReviewSettings {
  /** More reps short than this in a session is a clear miss: keep the weight. */
  nearMissMaxReps: number;
  /** This many orange days → the smaller increment. */
  orangeDaysForSmaller: number;
  /** This many red days → the smaller increment. */
  redDaysForSmaller: number;
}

export const DEFAULT_WAVE_REVIEW_SETTINGS: WaveReviewSettings = {
  nearMissMaxReps: 2,
  orangeDaysForSmaller: 2,
  redDaysForSmaller: 1,
};

export type ReviewReason = 'allDone' | 'nearMiss' | 'tiredDays' | 'incomplete' | 'miss' | 'lowered';

export interface Recommendation {
  /** kg; 0 = keep the weight. */
  increment: number;
  reason: ReviewReason;
}

/**
 * Checked in this order: a clear miss or a lowered session → keep; an incomplete block, a near
 * miss or tired days → the smaller increment; otherwise the larger one. With a single increment
 * both are it.
 */
export function recommendReview(
  facts: ReviewFacts,
  method: Extract<ProgressionMethod, { type: 'waveReview' }>,
  settings: Partial<WaveReviewSettings> = {},
): Recommendation {
  const s = { ...DEFAULT_WAVE_REVIEW_SETTINGS, ...settings };
  const smaller = method.increments[0] ?? 0;
  const larger = method.increments.at(-1) ?? smaller;
  if (facts.maxMissedReps > s.nearMissMaxReps) return { increment: 0, reason: 'miss' };
  if (facts.loweredSessions >= 1) return { increment: 0, reason: 'lowered' };
  if (facts.sessionsLogged < facts.sessionsPlanned)
    return { increment: smaller, reason: 'incomplete' };
  if (facts.maxMissedReps >= 1) return { increment: smaller, reason: 'nearMiss' };
  if (
    facts.readiness.orange >= s.orangeDaysForSmaller ||
    facts.readiness.red >= s.redDaysForSmaller
  ) {
    return { increment: smaller, reason: 'tiredDays' };
  }
  return { increment: larger, reason: 'allDone' };
}

// ---------------------------------------------------------------------------
// Applying an increment
// ---------------------------------------------------------------------------

/** What the plan needs besides the 1RM; `block` picks the block of a blockStep rule. */
export type IncrementContext = Omit<PlanContext, 'oneRepMax'> & { block?: number };

const round1 = (v: number) => Math.round(v * 10) / 10;

/** The weeks of one block of the rule (blockStep: the block of the context). */
function blockPositions(rule: ProgressionRule, block: number): CyclePosition[] {
  const weeks = weeksPerBlock(rule) ?? 1;
  return Array.from({ length: weeks }, (_, week) => ({ block, week }));
}

/** The heaviest non-deload week of the wave: its position and planned total load. */
export function topWeek(
  rule: ProgressionRule,
  oneRepMax: number,
  ctx: IncrementContext,
): { position: CyclePosition; totalLoad: number; percent: number } {
  let best: { position: CyclePosition; totalLoad: number; percent: number } | null = null;
  for (const position of blockPositions(rule, ctx.block ?? 0)) {
    const planned = planExercise(rule, position, { ...ctx, oneRepMax });
    if (planned.deload) continue;
    if (!best || planned.load.totalLoad > best.totalLoad) {
      best = { position, totalLoad: planned.load.totalLoad, percent: planned.load.percent };
    }
  }
  if (!best) throw new Error('the rule has no working week');
  return best;
}

/**
 * The 1RM (rounded to 0,1) at which the heaviest week of the wave is planned exactly `increment`
 * kg heavier; the other weeks grow in proportion. For pull-ups / dips the formula works on the
 * total load, so the added weight grows by `increment` and body weight stays as it is.
 *
 * Why it lands exactly: target = old load + increment is a multiple of the plate step; at
 * 1RM = target / percent the raw load is the target itself, and rounding the 1RM to 0,1 moves it
 * by less than 0,1 kg — far inside half a step — so the rounded plan is the target.
 */
export function oneRepMaxForIncrement(
  rule: ProgressionRule,
  oneRepMax: number,
  increment: number,
  ctx: IncrementContext,
): number {
  if (increment === 0) return oneRepMax;
  const top = topWeek(rule, oneRepMax, ctx);
  return round1((top.totalLoad + increment) / top.percent);
}

/** The planned weight of the same week at the 1RM before the last increment; null without it. */
export function previousBlockLoad(
  rule: ProgressionRule,
  previousOneRepMax: number | null,
  position: CyclePosition,
  ctx: Omit<PlanContext, 'oneRepMax'>,
): number | null {
  if (previousOneRepMax === null) return null;
  return planExercise(rule, position, { ...ctx, oneRepMax: previousOneRepMax }).load.prescribedLoad;
}

/**
 * After a set of a main lift: the weight to offer for the remaining sets, or null.
 * Only after a clear miss (more than `nearMissMaxReps` short of the lower bound). The weight of
 * the same week of the last block when that is lower than today's plan; otherwise (no last
 * block) the plan −5 %, rounded down to the plate step.
 */
export function lowerSuggestion(input: {
  planned: number;
  repsMin: number;
  performedReps: number;
  previousLoad: number | null;
  roundTo?: number;
  nearMissMaxReps?: number;
}): number | null {
  const roundTo = input.roundTo ?? DEFAULT_LOAD_SETTINGS.roundTo;
  const tolerance = input.nearMissMaxReps ?? DEFAULT_WAVE_REVIEW_SETTINGS.nearMissMaxReps;
  if (input.repsMin - input.performedReps <= tolerance) return null;
  if (input.previousLoad !== null && input.previousLoad < input.planned) return input.previousLoad;
  const lower = Math.floor((input.planned * 0.95) / roundTo + 1e-9) * roundTo;
  return input.planned > 0 && lower < input.planned ? roundToStep(lower, roundTo) : null;
}
