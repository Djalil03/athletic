import {
  createParamDecorator,
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
  SetMetadata,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

export interface AuthUser {
  id: string;
  role: 'user' | 'admin';
}

export interface AccessTokenPayload {
  sub: string;
  role: AuthUser['role'];
}

/** The role of a user as it is stored now (task 064): what a route restricted to roles believes. */
export interface RoleLookup {
  roleOf(userId: string): Promise<AuthUser['role'] | null>;
}
export const ROLE_LOOKUP = Symbol('RoleLookup');

const IS_PUBLIC = 'isPublic';
const ROLES = 'roles';

/** Route without authentication. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Route restricted to roles. */
export const Roles = (...roles: AuthUser['role'][]) => SetMetadata(ROLES, roles);

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
  if (!req.user) throw new UnauthorizedException();
  return req.user;
});

/** Global guard: every route needs a valid access token unless marked @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
    @Optional() @Inject(ROLE_LOOKUP) private readonly roles?: RoleLookup,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
    } catch {
      throw new UnauthorizedException();
    }
    req.user = { id: payload.sub, role: payload.role };

    const roles = this.reflector.getAllAndOverride<AuthUser['role'][] | undefined>(ROLES, targets);
    if (!roles) return true;
    // A route for roles trusts the database, not the token: a role taken away stops at once, a
    // deleted account is signed out (task 064).
    const role = this.roles ? await this.roles.roleOf(payload.sub) : payload.role;
    if (!role) throw new UnauthorizedException();
    req.user = { id: payload.sub, role };
    if (!roles.includes(role)) throw new ForbiddenException();
    return true;
  }
}
