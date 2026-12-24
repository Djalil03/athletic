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

/** The password given to confirm a change or a deletion is not the account's (not a 401: the session is fine). */
export class WrongPasswordError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('wrong_password');
  }
}

/** The link for a new password is used, out of date, replaced or never was (task 064). */
export class ResetLinkInvalidError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('reset_link_invalid');
  }
}

/** The last administrator keeps the role and the account (task 064). */
export class LastAdminError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('last_admin');
  }
}

export class UserNotFoundError extends DomainError {
  readonly kind = 'notFound';
  constructor() {
    super('user_not_found');
  }
}
