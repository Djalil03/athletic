import type { Equipment, Locale } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';

export type Role = 'user' | 'admin';

export interface User {
  id: Id;
  email: string;
  passwordHash: string;
  displayName: string;
  locale: Locale;
  role: Role;
  /** «Что есть в моём зале» (task 025); null = not set, the search shows everything. */
  gymEquipment: Equipment[] | null;
  /** The weight step of dumbbells and kettlebells, kg per hand (task 032). */
  dumbbellStep: number;
  /** One's own water goal a day, ml (task 052); null — by body weight. */
  waterGoalMl: number | null;
}

export type NewUser = Pick<User, 'email' | 'passwordHash' | 'displayName' | 'locale'>;
export type ProfilePatch = Partial<
  Pick<User, 'displayName' | 'locale' | 'gymEquipment' | 'dumbbellStep' | 'waterGoalMl'>
>;

/** Emails are unique regardless of case and stored trimmed and lowercased. */
export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

/** A line of the admin list of users (task 064): who, never what they trained or ate. */
export interface UserSummary {
  id: Id;
  email: string;
  displayName: string;
  role: Role;
  createdAt: Date;
}
