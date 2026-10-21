import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { CONFIG, type AppConfig } from '../shared/config/config.js';
import type { Db } from '../shared/db/client.js';
import { DB } from '../shared/db/db.module.js';
import { refreshTokens, users } from '../shared/db/schema.js';
import type { AccessTokenPayload } from '../shared/http/auth.js';
import type { AuthResponseDto, LoginDto, RegisterDto, UserDto } from './auth.dto.js';
import { hashPassword, sha256, verifyPassword } from './password.js';

interface RefreshPayload {
  sub: string;
  jti: string;
}

type UserRow = typeof users.$inferSelect;

export const toUserDto = (u: UserRow): UserDto => ({
  id: u.id,
  email: u.email,
  displayName: u.displayName,
  locale: u.locale,
  role: u.role,
});

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(CONFIG) private readonly config: AppConfig,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.findByEmail(email);
    if (existing) throw new ConflictException('email_taken');

    const [user] = await this.db
      .insert(users)
      .values({
        email,
        passwordHash: await hashPassword(dto.password),
        displayName: dto.displayName.trim(),
        locale: dto.locale ?? 'ru',
      })
      .returning();
    return this.issue(user);
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const user = await this.findByEmail(dto.email.trim().toLowerCase());
    if (!user || !(await verifyPassword(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('invalid_credentials');
    }
    return this.issue(user);
  }

  /** Rotates the refresh token: the old one is revoked, a new pair is issued. */
  async refresh(token: string): Promise<AuthResponseDto> {
    const payload = await this.verifyRefresh(token);
    const [row] = await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshTokens.id, payload.jti),
          eq(refreshTokens.tokenHash, sha256(token)),
          isNull(refreshTokens.revokedAt),
          sql`${refreshTokens.expiresAt} > now()`,
        ),
      )
      .returning();
    if (!row) throw new UnauthorizedException('invalid_refresh_token');

    const user = await this.db.query.users.findFirst({ where: eq(users.id, row.userId) });
    if (!user) throw new UnauthorizedException();
    return this.issue(user);
  }

  async logout(token: string): Promise<void> {
    const payload = await this.verifyRefresh(token).catch(() => null);
    if (!payload) return;
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.id, payload.jti), isNull(refreshTokens.revokedAt)));
  }

  private findByEmail(email: string) {
    return this.db.query.users.findFirst({ where: sql`lower(${users.email}) = ${email}` });
  }

  private async verifyRefresh(token: string): Promise<RefreshPayload> {
    try {
      return await this.jwt.verifyAsync<RefreshPayload>(token, {
        secret: this.config.jwtRefreshSecret,
      });
    } catch {
      throw new UnauthorizedException('invalid_refresh_token');
    }
  }

  private async issue(user: UserRow): Promise<AuthResponseDto> {
    const access: AccessTokenPayload = { sub: user.id, role: user.role };
    const accessToken = await this.jwt.signAsync(access);

    const expiresAt = new Date(Date.now() + this.config.refreshTtlSeconds * 1000);
    const [row] = await this.db
      .insert(refreshTokens)
      .values({ userId: user.id, tokenHash: 'pending', expiresAt })
      .returning({ id: refreshTokens.id });
    const refreshToken = await this.jwt.signAsync(
      { sub: user.id, jti: row.id } satisfies RefreshPayload,
      { secret: this.config.jwtRefreshSecret, expiresIn: this.config.refreshTtlSeconds },
    );
    await this.db
      .update(refreshTokens)
      .set({ tokenHash: sha256(refreshToken) })
      .where(eq(refreshTokens.id, row.id));

    return {
      accessToken,
      refreshToken,
      expiresIn: this.config.accessTtlSeconds,
      user: toUserDto(user),
    };
  }
}
