import type {
  Change,
  CyclePhase,
  CycleWeek,
  Readiness,
  ReviewFacts,
  WeekStatus,
} from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { ProgramTemplate } from '../domain/catalog-reader.port.js';
import type { CycleReviewReason } from '../domain/cycle-review.js';
import type { ResultOutcome } from '../domain/one-rep-max.js';
import type { SessionPlan } from '../domain/session-plan.js';
import type { UserProgram } from '../domain/user-program.js';
import type { ExerciseResult, PersonalRecord } from '../domain/workout-log.js';

/** What the use cases return; the HTTP layer maps these to response DTOs. */

export interface UserProgramView {
  userProgram: UserProgram;
  template: ProgramTemplate;
}

export interface TodayView extends UserProgramView {
  /** The session shown: the first to do this week, or the one asked for. */
  plan: SessionPlan;
  /** The current week: each session done, skipped or to do, the hint, a stalled week. */
  week: WeekStatus;
  /** The wave of the running variant, a week per entry; userProgram.position marks the current one. */
  cycle: CycleWeek[];
  /** A wave review of the block that ended waits for a decision. */
  hasPendingReview: boolean;
}

export interface WorkoutResultView {
  workoutId: Id;
  results: readonly ExerciseResult[];
  /** Task 048: how long it took (null when not known), kg lifted, records set. */
  durationMinutes: number | null;
  tonnage: number;
  records: readonly PersonalRecord[];
  /** Null for a free workout. */
  userProgram: UserProgram | null;
  template: ProgramTemplate | null;
}

// Progress (task 003)

export interface OneRepMaxPointView {
  date: string;
  value: number;
  source: 'initial' | 'workout' | 'manual' | 'review';
  /** For source = review: the choice and the recommendation, kg. */
  review: { chosen: number; recommended: number } | null;
  readiness: Readiness | null;
  outcome: ResultOutcome | null;
  block: number | null;
  week: number | null;
  phase: CyclePhase | null;
}

export interface ProgressExerciseView {
  exerciseId: Id;
  name: string;
  bodyweightLoaded: boolean;
  /** Current 1RM, total load (the same as GET /me/one-rep-maxes). */
  oneRepMax: number | null;
  /** For weighted pull-ups / dips: 1RM minus the latest body weight. */
  addedOneRepMax: number | null;
  change: Change | null;
  points: number;
  /** A main lift of the running programme. */
  main: boolean;
}

export interface WorkoutHistoryItemView {
  id: Id;
  kind: 'program' | 'free' | 'skip';
  performedOn: string;
  notes: string | null;
  /** Can still be corrected or deleted (task 018). */
  editable: boolean;
  sessionName: string | null;
  readiness: Readiness | null;
  block: number | null;
  week: number | null;
  phase: CyclePhase | null;
  /** Task 048: how long it took (null when not known), kg lifted in the working sets. */
  durationMinutes: number | null;
  tonnage: number;
  exercises: {
    exerciseId: Id;
    name: string;
    /** For pull-ups / dips: the weight shown is the added one. */
    bodyweightLoaded: boolean;
    sets: {
      id: Id;
      load: number;
      totalLoad: number;
      reps: number;
      restSeconds: number | null;
      kind: 'working' | 'warmup';
    }[];
    outcome: ResultOutcome | null;
    missedReps: number | null;
    oneRepMaxBefore: number | null;
    oneRepMaxAfter: number | null;
    isPr: boolean;
  }[];
}

export interface WorkoutHistoryView {
  items: WorkoutHistoryItemView[];
  nextCursor: string | null;
}

// Wave review (task 010)

export interface CycleReviewView {
  userProgramId: Id;
  /** The block that ended, 0-based. */
  block: number;
  weeksPerBlock: number;
  /** The wave of the running variant, a week per entry. */
  cycle: CycleWeek[];
  exercises: {
    exerciseId: Id;
    name: string;
    bodyweightLoaded: boolean;
    /** A wave lift (repWave: pull-ups, dips) — shown large; the other main lifts in a list. */
    wave: boolean;
    facts: ReviewFacts;
    recommended: number;
    reason: CycleReviewReason;
    options: number[];
    oneRepMax: number | null;
    previews: {
      increment: number;
      /** The heaviest week, 0-based (null when there is nothing to plan). */
      week: number | null;
      topWeekLoadBefore: number | null;
      topWeekLoadAfter: number | null;
    }[];
  }[];
}

export interface CycleReviewResultView {
  block: number;
  exercises: {
    exerciseId: Id;
    name: string;
    chosen: number;
    oneRepMaxBefore: number | null;
    oneRepMaxAfter: number | null;
  }[];
}
