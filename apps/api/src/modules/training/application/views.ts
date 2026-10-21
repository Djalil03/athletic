import type { CyclePhase, CycleWeek, Readiness } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { ProgramTemplate } from '../domain/catalog-reader.port.js';
import type { ResultOutcome } from '../domain/one-rep-max.js';
import type { Change } from '../domain/progress.js';
import type { SessionPlan } from '../domain/session-plan.js';
import type { UserProgram } from '../domain/user-program.js';
import type { ExerciseResult } from '../domain/workout-log.js';

/** What the use cases return; the HTTP layer maps these to response DTOs. */

export interface UserProgramView {
  userProgram: UserProgram;
  template: ProgramTemplate;
}

export interface TodayView extends UserProgramView {
  plan: SessionPlan;
  /** The wave of the running variant, a week per entry; userProgram.position marks the current one. */
  cycle: CycleWeek[];
}

export interface WorkoutResultView extends UserProgramView {
  workoutId: Id;
  results: readonly ExerciseResult[];
}

// Progress (task 003)

export interface OneRepMaxPointView {
  date: string;
  value: number;
  source: 'initial' | 'workout' | 'manual';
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
  performedOn: string;
  sessionName: string | null;
  readiness: Readiness;
  block: number | null;
  week: number | null;
  phase: CyclePhase | null;
  exercises: {
    exerciseId: Id;
    name: string;
    sets: { load: number; totalLoad: number; reps: number }[];
    outcome: ResultOutcome | null;
    missedReps: number | null;
    oneRepMaxBefore: number | null;
    oneRepMaxAfter: number | null;
  }[];
}

export interface WorkoutHistoryView {
  items: WorkoutHistoryItemView[];
  nextCursor: string | null;
}
