import { Inject, Injectable } from '@nestjs/common';
import { InvalidRefreshTokenError, SessionUserMissingError } from '../domain/errors.js';
import {
  REFRESH_TOKEN_REPOSITORY,
  TOKEN_SERVICE,
  USER_REPOSITORY,
  type RefreshTokenRepository,
  type TokenService,
  type UserRepository,
} from '../domain/ports.js';
import { SessionIssuer, type Session } from './session-issuer.js';

/** Rotates the refresh token: the old one is revoked, a new pair is issued. */
@Injectable()
export class RefreshSession {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(TOKEN_SERVICE) private readonly tokens: TokenService,
    private readonly sessions: SessionIssuer,
  ) {}

  async execute(refreshToken: string): Promise<Session> {
    const claims = await this.tokens.verifyRefresh(refreshToken);
    if (!claims) throw new InvalidRefreshTokenError();

    const userId = await this.refreshTokens.consume(
      claims.jti,
      this.tokens.fingerprint(refreshToken),
    );
    if (!userId) throw new InvalidRefreshTokenError();

    const user = await this.users.findById(userId);
    if (!user) throw new SessionUserMissingError();
    return this.sessions.issue(user);
  }
}
