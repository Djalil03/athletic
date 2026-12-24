import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { SessionUserMissingError, WrongPasswordError } from '../domain/errors.js';
import {
  ATTEMPT_LIMITER,
  PASSWORD_HASHER,
  PASSWORD_RESET_REPOSITORY,
  REFRESH_TOKEN_REPOSITORY,
  USER_REPOSITORY,
  type AttemptLimiter,
  type PasswordHasher,
  type PasswordResetRepository,
  type RefreshTokenRepository,
  type UserRepository,
} from '../domain/ports.js';
import type { User } from '../domain/user.js';
import { SessionIssuer, type Session } from './session-issuer.js';

/**
 * The account of the one who is signed in asks for their password first (task 064): checked as a
 * sign-in is — counted against the same limit (060), so a stolen session cannot guess it.
 */
abstract class PasswordConfirmed {
  constructor(
    protected readonly users: UserRepository,
    protected readonly hasher: PasswordHasher,
    protected readonly attempts: AttemptLimiter,
  ) {}

  protected async confirm(userId: Id, password: string, ip: string): Promise<User> {
    const user = await this.users.findById(userId);
    if (!user) throw new SessionUserMissingError();
    await this.attempts.signInStarted(user.email.toLowerCase(), ip);
    if (!(await this.hasher.verify(password, user.passwordHash))) throw new WrongPasswordError();
    await this.attempts.signedIn(user.email.toLowerCase(), ip);
    return user;
  }
}

/** «Сменить пароль»: the old one is asked for; every other device signs in again. */
@Injectable()
export class ChangePassword extends PasswordConfirmed {
  constructor(
    @Inject(USER_REPOSITORY) users: UserRepository,
    @Inject(PASSWORD_HASHER) hasher: PasswordHasher,
    @Inject(ATTEMPT_LIMITER) attempts: AttemptLimiter,
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(PASSWORD_RESET_REPOSITORY) private readonly resets: PasswordResetRepository,
    private readonly sessions: SessionIssuer,
  ) {
    super(users, hasher, attempts);
  }

  /** A new session for this device; the refresh tokens of all the others are revoked. */
  async execute(input: {
    userId: Id;
    currentPassword: string;
    newPassword: string;
    ip: string;
  }): Promise<Session> {
    const user = await this.confirm(input.userId, input.currentPassword, input.ip);
    await this.users.setPassword(user.id, await this.hasher.hash(input.newPassword));
    await this.refreshTokens.revokeAll(user.id);
    // A link asked for earlier would let the old password's owner in again.
    await this.resets.revokeAll(user.id);
    return this.sessions.issue(user);
  }
}

/** «Удалить аккаунт»: the password, then everything of the user goes at once (rows cascade). */
@Injectable()
export class DeleteAccount extends PasswordConfirmed {
  constructor(
    @Inject(USER_REPOSITORY) users: UserRepository,
    @Inject(PASSWORD_HASHER) hasher: PasswordHasher,
    @Inject(ATTEMPT_LIMITER) attempts: AttemptLimiter,
  ) {
    super(users, hasher, attempts);
  }

  async execute(input: { userId: Id; password: string; ip: string }): Promise<void> {
    const user = await this.confirm(input.userId, input.password, input.ip);
    await this.users.deleteAccount(user.id);
  }
}
