import type { Locale } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';

export type Role = 'user' | 'admin';

export interface User {
  id: Id;
  email: string;
  passwordHash: string;
  displayName: string;
  locale: Locale;
  role: Role;
}

export type NewUser = Pick<User, 'email' | 'passwordHash' | 'displayName' | 'locale'>;
export type ProfilePatch = Partial<Pick<User, 'displayName' | 'locale'>>;

/** Emails are unique regardless of case and stored trimmed and lowercased. */
export const normalizeEmail = (email: string): string => email.trim().toLowerCase();
