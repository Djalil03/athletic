import { randomBytes } from 'node:crypto';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { InvalidCredentialsError } from '../domain/errors.js';
import {
  ATTEMPT_LIMITER,
  PASSWORD_HASHER,
  USER_REPOSITORY,
  type AttemptLimiter,
  type PasswordHasher,
  type UserRepository,
} from '../domain/ports.js';
import { normalizeEmail } from '../domain/user.js';
import { SessionIssuer, type Session } from './session-issuer.js';

@Injectable()
export class Login implements OnModuleInit {
  /** A hash of nobody's password: an unknown address costs the same time as a wrong password. */
  private unknownUser = '';

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(ATTEMPT_LIMITER) private readonly attempts: AttemptLimiter,
    private readonly sessions: SessionIssuer,
  ) {}

  async onModuleInit(): Promise<void> {
    this.unknownUser = await this.hasher.hash(randomBytes(16).toString('hex'));
  }

  async execute(input: { email: string; password: string; ip: string }): Promise<Session> {
    const email = normalizeEmail(input.email);
    // Counted before the password is looked at (task 060): 429 for a pair with five failures,
    // whatever it sends now.
    await this.attempts.signInStarted(email, input.ip);
    const user = await this.users.findByEmail(email);
    const verified = await this.hasher.verify(
      input.password,
      user?.passwordHash ?? this.unknownUser,
    );
    if (!user || !verified) throw new InvalidCredentialsError();
    await this.attempts.signedIn(email, input.ip);
    return this.sessions.issue(user);
  }
}
