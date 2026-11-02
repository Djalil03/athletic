import type { Id } from '../../../shared/kernel/index.js';
import type { NewUser, ProfilePatch, Role, User } from './user.js';

export interface UserRepository {
  /** `email` must already be normalised (see normalizeEmail). */
  findByEmail(email: string): Promise<User | null>;
  findById(id: Id): Promise<User | null>;
  create(user: NewUser): Promise<User>;
  updateProfile(id: Id, patch: ProfilePatch): Promise<User | null>;
}

export interface RefreshTokenRepository {
  /** Reserves a row; its id becomes the token's `jti`, the hash is stored once the token is signed. */
  reserve(userId: Id, expiresAt: Date): Promise<Id>;
  setHash(id: Id, tokenHash: string): Promise<void>;
  /** Revokes the token if it is live (hash matches, not revoked, not expired). Its user, or null. */
  consume(id: Id, tokenHash: string): Promise<Id | null>;
  revoke(id: Id): Promise<void>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, stored: string): Promise<boolean>;
}

export interface RefreshClaims {
  sub: Id;
  jti: Id;
}

export interface TokenService {
  signAccess(claims: { sub: Id; role: Role }): Promise<string>;
  signRefresh(claims: RefreshClaims): Promise<string>;
  /** null when the signature or expiry is not valid. */
  verifyRefresh(token: string): Promise<RefreshClaims | null>;
  /** What is stored instead of the refresh token itself. */
  fingerprint(token: string): string;
}

/** Who may register (task 059): anyone, or whoever has the invite code. */
export interface InvitePolicy {
  codeRequired(): boolean;
  /** Always true when no code is required; compares in constant time otherwise. */
  accepts(code: string | undefined): boolean;
}

export const USER_REPOSITORY = Symbol('UserRepository');
export const REFRESH_TOKEN_REPOSITORY = Symbol('RefreshTokenRepository');
export const PASSWORD_HASHER = Symbol('PasswordHasher');
export const TOKEN_SERVICE = Symbol('TokenService');
export const INVITE_POLICY = Symbol('InvitePolicy');
