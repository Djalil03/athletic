import { DEFAULT_LOCALE, type Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import { EmailTakenError } from '../domain/errors.js';
import {
  PASSWORD_HASHER,
  USER_REPOSITORY,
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
}

@Injectable()
export class Register {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    private readonly sessions: SessionIssuer,
  ) {}

  async execute(input: RegisterInput): Promise<Session> {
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
