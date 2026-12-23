import { DEFAULT_LOCALE, type Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import { EmailTakenError, InviteRequiredError } from '../domain/errors.js';
import {
  ATTEMPT_LIMITER,
  INVITE_POLICY,
  PASSWORD_HASHER,
  USER_REPOSITORY,
  type AttemptLimiter,
  type InvitePolicy,
  type PasswordHasher,
  type UserRepository,
} from '../domain/ports.js';
import { normalizeEmail } from '../domain/user.js';
import { SessionIssuer, type Session } from './session-issuer.js';

export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
  locale?: Locale;
  inviteCode?: string;
  ip: string;
}

/** Whether registration asks for a code; the form shows the field by it (task 059). */
@Injectable()
export class GetRegistrationRules {
  constructor(@Inject(INVITE_POLICY) private readonly invites: InvitePolicy) {}

  execute(): { codeRequired: boolean } {
    return { codeRequired: this.invites.codeRequired() };
  }
}

@Injectable()
export class Register {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    private readonly sessions: SessionIssuer,
    @Inject(INVITE_POLICY) private readonly invites: InvitePolicy,
    @Inject(ATTEMPT_LIMITER) private readonly attempts: AttemptLimiter,
  ) {}

  async execute(input: RegisterInput): Promise<Session> {
    // Before the e-mail check: without the code nobody learns which addresses are taken.
    // Guessing the code is slowed down per IP (task 060).
    if (this.invites.codeRequired()) await this.attempts.inviteChecked(input.ip);
    if (!this.invites.accepts(input.inviteCode)) {
      await this.attempts.inviteWrong(input.ip);
      throw new InviteRequiredError();
    }
    const email = normalizeEmail(input.email);
    if (await this.users.findByEmail(email)) throw new EmailTakenError();

    const user = await this.users.create({
      email,
      passwordHash: await this.hasher.hash(input.password),
      displayName: input.displayName.trim(),
      locale: input.locale ?? DEFAULT_LOCALE,
    });
    return this.sessions.issue(user);
  }
}
