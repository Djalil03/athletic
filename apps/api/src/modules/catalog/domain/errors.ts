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
