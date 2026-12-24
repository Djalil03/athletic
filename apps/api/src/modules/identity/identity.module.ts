import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { CONFIG, type AppConfig } from '../../shared/config/config.js';
import { AuthGuard, ROLE_LOOKUP } from '../../shared/http/auth.js';
import { ChangePassword, DeleteAccount } from './application/account.use-cases.js';
import { GetMe } from './application/get-me.use-case.js';
import { Login } from './application/login.use-case.js';
import { Logout } from './application/logout.use-case.js';
import { IssuePasswordLink, ResetPassword } from './application/password-reset.use-cases.js';
import { RefreshSession } from './application/refresh-session.use-case.js';
import { GetRegistrationRules, Register } from './application/register.use-case.js';
import { SessionIssuer } from './application/session-issuer.js';
import { UpdateMe } from './application/update-me.use-case.js';
import {
  ATTEMPT_LIMITER,
  INVITE_POLICY,
  PASSWORD_HASHER,
  PASSWORD_RESET_REPOSITORY,
  REFRESH_TOKEN_REPOSITORY,
  TOKEN_SERVICE,
  USER_REPOSITORY,
} from './domain/ports.js';
import { ConfigInvitePolicy } from './infrastructure/config-invite-policy.js';
import { DrizzleAttemptLimiter } from './infrastructure/drizzle-attempt-limiter.js';
import { DrizzlePasswordResetRepository } from './infrastructure/drizzle-password-reset.repository.js';
import { DrizzleRoleLookup } from './infrastructure/drizzle-role-lookup.js';
import { DrizzleRefreshTokenRepository } from './infrastructure/drizzle-refresh-token.repository.js';
import { DrizzleUserRepository } from './infrastructure/drizzle-user.repository.js';
import { JwtTokenService } from './infrastructure/jwt-token.service.js';
import { ScryptPasswordHasher } from './infrastructure/scrypt-password-hasher.js';
import { AuthController } from './interface/http/auth.controller.js';

/** Users, roles, passwords, access/refresh tokens; the global auth guard. */
@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      inject: [CONFIG],
      useFactory: (config: AppConfig) => ({
        secret: config.jwtAccessSecret,
        signOptions: { expiresIn: config.accessTtlSeconds },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: USER_REPOSITORY, useClass: DrizzleUserRepository },
    { provide: REFRESH_TOKEN_REPOSITORY, useClass: DrizzleRefreshTokenRepository },
    { provide: PASSWORD_HASHER, useClass: ScryptPasswordHasher },
    { provide: TOKEN_SERVICE, useClass: JwtTokenService },
    { provide: INVITE_POLICY, useClass: ConfigInvitePolicy },
    { provide: ATTEMPT_LIMITER, useClass: DrizzleAttemptLimiter },
    { provide: PASSWORD_RESET_REPOSITORY, useClass: DrizzlePasswordResetRepository },
    { provide: ROLE_LOOKUP, useClass: DrizzleRoleLookup },
    SessionIssuer,
    Register,
    GetRegistrationRules,
    Login,
    RefreshSession,
    Logout,
    GetMe,
    UpdateMe,
    ChangePassword,
    DeleteAccount,
    ResetPassword,
    IssuePasswordLink,
  ],
  exports: [GetMe, UpdateMe, ChangePassword, DeleteAccount, IssuePasswordLink, USER_REPOSITORY],
})
export class IdentityModule {}
