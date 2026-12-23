import { DomainError } from '../../../shared/kernel/index.js';

export class EmailTakenError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('email_taken');
  }
}

/** Registration asks for an invite code (REGISTRATION_CODE, task 059) and this one is not it. */
export class InviteRequiredError extends DomainError {
  readonly kind = 'forbidden';
  constructor() {
    super('invite_required');
  }
}

/** Too many failed sign-ins or wrong invite codes lately (task 060). */
export class TooManyAttemptsError extends DomainError {
  readonly kind = 'tooMany';
  constructor(override readonly retryAfterSeconds: number) {
    super('too_many_attempts', { retryAfterSeconds });
  }
}

export class InvalidCredentialsError extends DomainError {
  readonly kind = 'unauthorized';
  constructor() {
    super('invalid_credentials');
  }
}

export class InvalidRefreshTokenError extends DomainError {
  readonly kind = 'unauthorized';
  constructor() {
    super('invalid_refresh_token');
  }
}

/** A valid refresh token whose user no longer exists. */
export class SessionUserMissingError extends DomainError {
  readonly kind = 'unauthorized';
  constructor() {
    super(null);
  }
}
