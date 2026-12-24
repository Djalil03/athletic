import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { ResetLinkInvalidError, UserNotFoundError } from '../domain/errors.js';
import {
  ATTEMPT_LIMITER,
  PASSWORD_HASHER,
  PASSWORD_RESET_REPOSITORY,
  REFRESH_TOKEN_REPOSITORY,
  RESET_LINK_HOURS,
  USER_REPOSITORY,
  type AttemptLimiter,
  type PasswordHasher,
  type PasswordResetRepository,
  type RefreshTokenRepository,
  type UserRepository,
} from '../domain/ports.js';

const hashOf = (token: string) => createHash('sha256').update(token).digest('hex');

/** The owner's «Ссылка для нового пароля»: shown once, never stored (only its hash). */
@Injectable()
export class IssuePasswordLink {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_RESET_REPOSITORY) private readonly resets: PasswordResetRepository,
  ) {}

  async execute(userId: Id): Promise<{ token: string; expiresAt: Date }> {
    if ((await this.users.roleOf(userId)) === null) throw new UserNotFoundError();
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + RESET_LINK_HOURS * 3_600_000);
    await this.resets.issue(userId, hashOf(token), expiresAt);
    return { token, expiresAt };
  }
}

/** The page /reset/:token: a new password by the link, once; every session of the user ends. */
@Injectable()
export class ResetPassword {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(PASSWORD_RESET_REPOSITORY) private readonly resets: PasswordResetRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(ATTEMPT_LIMITER) private readonly attempts: AttemptLimiter,
  ) {}

  async execute(input: { token: string; password: string; ip: string }): Promise<void> {
    // Guessing links is slowed down per IP, as guessing the invite code is (task 060).
    await this.attempts.resetChecked(input.ip);
    const userId = await this.resets.consume(hashOf(input.token));
    if (!userId) {
      await this.attempts.resetWrong(input.ip);
      throw new ResetLinkInvalidError();
    }
    await this.users.setPassword(userId, await this.hasher.hash(input.password));
    await this.refreshTokens.revokeAll(userId);
  }
}
