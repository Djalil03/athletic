import { DomainError } from '../../../shared/kernel/index.js';

export class EmailTakenError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('email_taken');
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
