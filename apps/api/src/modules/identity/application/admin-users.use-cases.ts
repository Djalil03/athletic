import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import {
  LAST_WORKOUT_READER,
  USER_REPOSITORY,
  type LastWorkoutReader,
  type UserRepository,
} from '../domain/ports.js';
import type { Role, UserSummary } from '../domain/user.js';

export interface UserListItem extends UserSummary {
  /** YYYY-MM-DD, null for none. */
  lastWorkoutOn: string | null;
}

export const USERS_PAGE = 50;

/** «Пользователи» of the admin area: who they are and when they last trained — no more. */
@Injectable()
export class ListUsers {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(LAST_WORKOUT_READER) private readonly workouts: LastWorkoutReader,
  ) {}

  async execute(q: string, offset: number): Promise<{ items: UserListItem[]; more: boolean }> {
    const page = await this.users.list(q, USERS_PAGE, offset);
    const last = await this.workouts.lastOn(page.items.map((u) => u.id));
    return {
      more: page.more,
      items: page.items.map((u) => ({ ...u, lastWorkoutOn: last.get(u.id) ?? null })),
    };
  }
}

/** Makes an administrator or takes the role away; the only administrator keeps it (409 last_admin). */
@Injectable()
export class SetUserRole {
  constructor(@Inject(USER_REPOSITORY) private readonly users: UserRepository) {}

  async execute(userId: Id, role: Role): Promise<void> {
    await this.users.setRole(userId, role);
  }
}
