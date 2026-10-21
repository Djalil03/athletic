import { Inject, Injectable } from '@nestjs/common';
import { CONFIG, type AppConfig } from '../../../shared/config/config.js';
import {
  REFRESH_TOKEN_REPOSITORY,
  TOKEN_SERVICE,
  type RefreshTokenRepository,
  type TokenService,
} from '../domain/ports.js';
import type { User } from '../domain/user.js';

export interface Session {
  accessToken: string;
  refreshToken: string;
  /** Access token lifetime, seconds. */
  expiresIn: number;
  user: User;
}

/** A fresh access token plus a refresh token tracked in the database (so it can be rotated). */
@Injectable()
export class SessionIssuer {
  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(TOKEN_SERVICE) private readonly tokens: TokenService,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  async issue(user: User): Promise<Session> {
    const accessToken = await this.tokens.signAccess({ sub: user.id, role: user.role });

    const expiresAt = new Date(Date.now() + this.config.refreshTtlSeconds * 1000);
    const jti = await this.refreshTokens.reserve(user.id, expiresAt);
    const refreshToken = await this.tokens.signRefresh({ sub: user.id, jti });
    await this.refreshTokens.setHash(jti, this.tokens.fingerprint(refreshToken));

    return { accessToken, refreshToken, expiresIn: this.config.accessTtlSeconds, user };
  }
}
