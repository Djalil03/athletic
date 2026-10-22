import { DomainError, type FieldError } from '../../../shared/kernel/index.js';

/** details: FieldError[] — the questionnaire cannot be saved. */
export class InvalidProfileError extends DomainError {
  readonly kind = 'invalid';
  constructor(errors: FieldError[]) {
    super('invalid_profile', errors);
  }
}

/** No nutrition profile yet: the questionnaire first (SPEC nutrition 4). */
export class ProfileRequiredError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('profile_required');
  }
}

/** No body weight on or before the day: the targets need one (SPEC nutrition 8). */
export class WeightRequiredError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('weight_required');
  }
}
