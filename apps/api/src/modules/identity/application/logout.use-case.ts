import { Inject, Injectable } from '@nestjs/common';
import {
  REFRESH_TOKEN_REPOSITORY,
  TOKEN_SERVICE,
  type RefreshTokenRepository,
  type TokenService,
} from '../domain/ports.js';

/** Revokes the refresh token. An invalid token is ignored: the client is signed out either way. */
@Injectable()
export class Logout {
  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(TOKEN_SERVICE) private readonly tokens: TokenService,
  ) {}

  async execute(refreshToken: string): Promise<void> {
    const claims = await this.tokens.verifyRefresh(refreshToken);
    if (!claims) return;
    await this.refreshTokens.revoke(claims.jti);
  }
}
