import type { Id } from '../../../shared/kernel/index.js';
import type { NewUser, ProfilePatch, Role, User, UserSummary } from './user.js';

export interface UserRepository {
  /** `email` must already be normalised (see normalizeEmail). */
  findByEmail(email: string): Promise<User | null>;
  findById(id: Id): Promise<User | null>;
  create(user: NewUser): Promise<User>;
  updateProfile(id: Id, patch: ProfilePatch): Promise<User | null>;
  setPassword(id: Id, passwordHash: string): Promise<void>;
  /** The role in the database now, not in a token (task 064); null for no such user. */
  roleOf(id: Id): Promise<Role | null>;
  /** Name or address contains `q`; newest first; one more than `limit` is read to say `more`. */
  list(q: string, limit: number, offset: number): Promise<{ items: UserSummary[]; more: boolean }>;
  /** `role` for the user; LastAdminError when it takes the role from the only administrator. */
  setRole(id: Id, role: Role): Promise<void>;
  /**
   * Deletes the user with everything of theirs (the rows cascade) and the counters kept by their
   * name; LastAdminError for the only administrator.
   */
  deleteAccount(id: Id): Promise<void>;
}

/** The days of the last workout of each user, to show «когда занимался» to the owner (task 064). */
export interface LastWorkoutReader {
  /** YYYY-MM-DD by user; users with no workouts are not in the map. */
  lastOn(userIds: Id[]): Promise<Map<Id, string>>;
}

/** Links for a new password (task 064); only the hash of the token is kept. */
export interface PasswordResetRepository {
  /** Takes the earlier unused links of the user away and stores this one. */
  issue(userId: Id, tokenHash: string, expiresAt: Date): Promise<void>;
  /** Marks the link used if it is live (known, not used, not out of date); its user, or null. */
  consume(tokenHash: string): Promise<Id | null>;
  /** All links of the user (the password changed another way). */
  revokeAll(userId: Id): Promise<void>;
}

export interface RefreshTokenRepository {
  /** Reserves a row; its id becomes the token's `jti`, the hash is stored once the token is signed. */
  reserve(userId: Id, expiresAt: Date): Promise<Id>;
  setHash(id: Id, tokenHash: string): Promise<void>;
  /** Revokes the token if it is live (hash matches, not revoked, not expired). Its user, or null. */
  consume(id: Id, tokenHash: string): Promise<Id | null>;
  revoke(id: Id): Promise<void>;
  /** Every live token of the user: the password changed, every device signs in again. */
  revokeAll(userId: Id): Promise<void>;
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

/** The limits on attempts (task 060): 15 minutes; a pair «address + IP», and an IP for all addresses. */
export const ATTEMPT_LIMITS = { windowSeconds: 15 * 60, perPair: 5, perIp: 50 } as const;

/** Failed sign-ins and wrong invite codes, counted (in the database) so the guessing is slow. */
export interface AttemptLimiter {
  /**
   * A sign-in is about to be checked: counts it and says no (TooManyAttemptsError) when the pair
   * has had ATTEMPT_LIMITS.perPair failures lately or the IP ATTEMPT_LIMITS.perIp. The count is
   * taken before the password is checked, so it stands for a failure until `signedIn` says otherwise.
   * Blocks by the pair, never by the address alone: a stranger could lock the owner out.
   */
  signInStarted(email: string, ip: string): Promise<void>;
  /** The password was right: the pair starts from zero. */
  signedIn(email: string, ip: string): Promise<void>;
  /** A registration is about to look at its invite code: no, when this IP has guessed too often. */
  inviteChecked(ip: string): Promise<void>;
  inviteWrong(ip: string): Promise<void>;
  /** A link for a new password is about to be tried: no, when this IP has guessed too often (064). */
  resetChecked(ip: string): Promise<void>;
  resetWrong(ip: string): Promise<void>;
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
export const ATTEMPT_LIMITER = Symbol('AttemptLimiter');
export const PASSWORD_RESET_REPOSITORY = Symbol('PasswordResetRepository');
export const LAST_WORKOUT_READER = Symbol('LastWorkoutReader');

/** The link for a new password lives this long (task 064). */
export const RESET_LINK_HOURS = 24;
