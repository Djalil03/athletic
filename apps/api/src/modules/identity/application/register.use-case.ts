import { DEFAULT_LOCALE, type Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import { EmailTakenError, InviteRequiredError } from '../domain/errors.js';
import {
  INVITE_POLICY,
  PASSWORD_HASHER,
  USER_REPOSITORY,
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
  ) {}

  async execute(input: RegisterInput): Promise<Session> {
    // Before the e-mail check: without the code nobody learns which addresses are taken.
    if (!this.invites.accepts(input.inviteCode)) throw new InviteRequiredError();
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
