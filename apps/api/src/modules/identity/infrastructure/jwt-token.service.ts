import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash } from 'node:crypto';
import { CONFIG, type AppConfig } from '../../../shared/config/config.js';
import type { AccessTokenPayload } from '../../../shared/http/auth.js';
import type { RefreshClaims, TokenService } from '../domain/ports.js';

/** Access tokens use the module-wide secret and TTL; refresh tokens their own secret. */
@Injectable()
export class JwtTokenService implements TokenService {
  constructor(
    private readonly jwt: JwtService,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  signAccess(claims: AccessTokenPayload): Promise<string> {
    return this.jwt.signAsync(claims);
  }

  signRefresh(claims: RefreshClaims): Promise<string> {
    return this.jwt.signAsync(claims, {
      secret: this.config.jwtRefreshSecret,
      expiresIn: this.config.refreshTtlSeconds,
    });
  }

  async verifyRefresh(token: string): Promise<RefreshClaims | null> {
    try {
      return await this.jwt.verifyAsync<RefreshClaims>(token, {
        secret: this.config.jwtRefreshSecret,
      });
    } catch {
      return null;
    }
  }

  fingerprint(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
