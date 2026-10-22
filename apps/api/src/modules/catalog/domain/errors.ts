import { DomainError, type FieldError } from '../../../shared/kernel/index.js';
import type { ExerciseUsage } from './exercise.js';
import type { ProgramUsage } from './program-draft.js';

export class ProgramNotFoundError extends DomainError {
  readonly kind = 'notFound';
  constructor() {
    super('program_not_found');
  }
}

export class ExerciseNotFoundError extends DomainError {
  readonly kind = 'notFound';
  constructor() {
    super('exercise_not_found');
  }
}

/** details: FieldError[] */
export class InvalidExerciseError extends DomainError {
  readonly kind = 'invalid';
  constructor(errors: FieldError[]) {
    super('invalid_exercise', errors);
  }
}

/** details: FieldError[] */
export class InvalidProgramError extends DomainError {
  readonly kind = 'invalid';
  constructor(errors: FieldError[]) {
    super('invalid_program', errors);
  }
}

/** details: ExerciseUsage — the programmes it is in and how many sets were logged with it. */
export class ExerciseInUseError extends DomainError {
  readonly kind = 'conflict';
  constructor(usage: ExerciseUsage) {
    super('exercise_in_use', usage);
  }
}

/** details: ProgramUsage. */
export class ProgramInUseError extends DomainError {
  readonly kind = 'conflict';
  constructor(usage: ProgramUsage) {
    super('program_in_use', usage);
  }
}

/** A page cursor the server did not hand out. */
export class InvalidCursorError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('invalid_cursor');
  }
}

/** POST /programs/recommend with answers outside the vocabulary (task 033). */
export class InvalidAnswersError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('invalid_answers');
  }
}

/** details: FieldError[] — a draft of «моя тренировка» that cannot be saved (task 037). */
export class InvalidSessionError extends DomainError {
  readonly kind = 'invalid';
  constructor(errors: FieldError[]) {
    super('invalid_session', errors);
  }
}

/** Not one of the athlete's own sessions (or not there any more). */
export class MyWorkoutNotFoundError extends DomainError {
  readonly kind = 'notFound';
  constructor() {
    super('my_workout_not_found');
  }
}

/** «Моя тренировка» is in an own programme: take it out of the programme first (SPEC 8). */
export class SessionInProgramError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('session_in_program');
  }
}
