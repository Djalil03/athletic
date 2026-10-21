import { Inject, Injectable } from '@nestjs/common';
import { InvalidCredentialsError } from '../domain/errors.js';
import {
  PASSWORD_HASHER,
  USER_REPOSITORY,
  type PasswordHasher,
  type UserRepository,
} from '../domain/ports.js';
import { normalizeEmail } from '../domain/user.js';
import { SessionIssuer, type Session } from './session-issuer.js';

@Injectable()
export class Login {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    private readonly sessions: SessionIssuer,
  ) {}

  async execute(input: { email: string; password: string }): Promise<Session> {
    const user = await this.users.findByEmail(normalizeEmail(input.email));
    if (!user || !(await this.hasher.verify(input.password, user.passwordHash))) {
      throw new InvalidCredentialsError();
    }
    return this.sessions.issue(user);
  }
}
