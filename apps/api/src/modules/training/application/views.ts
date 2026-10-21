import type { CycleWeek } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { ProgramTemplate } from '../domain/catalog-reader.port.js';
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
