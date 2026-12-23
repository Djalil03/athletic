import { DomainError } from '../../../shared/kernel/index.js';
import type { Id } from '../../../shared/kernel/index.js';

export class ProgramNotFoundError extends DomainError {
  readonly kind = 'notFound';
  constructor() {
    super('program_not_found');
  }
}

export class UnknownVariantError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('unknown_variant');
  }
}

export class UserProgramNotFoundError extends DomainError {
  readonly kind = 'notFound';
  constructor() {
    super('user_program_not_found');
  }
}

export class ProgramHasNoSessionsError extends DomainError {
  readonly kind = 'notFound';
  constructor() {
    super('program_has_no_sessions');
  }
}

/** The slot has no progression rule at all. */
export class NoRuleError extends DomainError {
  readonly kind = 'notFound';
  constructor(slotId: Id) {
    super(`no_rule:${slotId}`);
  }
}

export class UnknownExerciseError extends DomainError {
  readonly kind = 'invalid';
  constructor(exerciseId: Id) {
    super(`unknown_exercise:${exerciseId}`);
  }
}

export class RepsOutOfRangeError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('reps_out_of_range');
  }
}

/** Weighted pull-ups / dips are computed from body weight, and there is none yet. */
export class BodyweightRequiredError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('bodyweight_required');
  }
}

/**
 * Logged a session that is not open in the current week: not in the template, already done or
 * skipped (task 015; a stale screen, another tab).
 */
export class SessionNotAvailableError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('session_not_available');
  }
}

/** The plan of a session that is not open in the current week (GET /me/today/sessions/:id). */
export class SessionNotInWeekError extends DomainError {
  readonly kind = 'notFound';
  constructor() {
    super('session_not_available');
  }
}

/** "Следующая неделя" for a week that is not the current one (and not the one just closed). */
export class WeekMismatchError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('week_mismatch');
  }
}

export class UnknownSessionExerciseError extends DomainError {
  readonly kind = 'invalid';
  constructor(slotId: Id) {
    super(`unknown_session_exercise:${slotId}`);
  }
}

/** A saved workout of a past block, or of a block with a review, is read-only (E3). */
export class WorkoutLockedError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('workout_locked');
  }
}

/** A correction names a set the workout does not have. */
export class UnknownSetError extends DomainError {
  readonly kind = 'invalid';
  constructor(setLogId: Id) {
    super(`unknown_set:${setLogId}`);
  }
}

/** No such workout of this user (or not of the running programme). */
export class WorkoutNotFoundError extends DomainError {
  readonly kind = 'notFound';
  constructor() {
    super('workout_not_found');
  }
}

/**
 * "Remember in the programme" with a change this workout does not have, or a version that
 * would not be valid. details: core validateOverrides errors (`path:code`), if any.
 */
export class InvalidOverridesError extends DomainError {
  readonly kind = 'invalid';
  constructor(errors: string[] = []) {
    super('invalid_overrides', errors);
  }
}

/** GET /me/workouts got a cursor this API did not hand out. */
export class InvalidCursorError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('invalid_cursor');
  }
}

/** The same idempotency key came with a different session (task 007). */
export class ClientIdReusedError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('client_id_reused');
  }
}

/** A client date too far from today: local dates are trusted within −2 / +1 days of UTC. */
export class PerformedOnOutOfRangeError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('performed_on_out_of_range');
  }
}

// Wave review (task 010)

/** The review was decided already (or closed as "keep" when the next block started). */
export class ReviewAlreadyDecidedError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('review_already_decided');
  }
}

export class UnknownReviewExerciseError extends DomainError {
  readonly kind = 'invalid';
  constructor(exerciseId: Id) {
    super('unknown_review_exercise', { exerciseId });
  }
}

export class IncrementNotAllowedError extends DomainError {
  readonly kind = 'invalid';
  constructor(exerciseId: Id) {
    super('increment_not_allowed', { exerciseId });
  }
}

/** Every lift of the review needs a decision, all in one request. */
export class DecisionsIncompleteError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('decisions_incomplete');
  }
}

/** "Снизить до … кг?" was not offered for this slot, or was already answered (task 032). */
export class NoPendingRollbackError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('no_pending_rollback');
  }
}

/** A workout with no working set of at least one rep says nothing: nothing to keep (task 061). */
export class EmptyWorkoutError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('empty_workout');
  }
}
