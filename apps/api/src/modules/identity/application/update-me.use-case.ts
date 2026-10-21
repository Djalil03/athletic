import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { USER_REPOSITORY, type UserRepository } from '../domain/ports.js';
import type { ProfilePatch, User } from '../domain/user.js';

@Injectable()
export class UpdateMe {
  constructor(@Inject(USER_REPOSITORY) private readonly users: UserRepository) {}

  async execute(userId: Id, patch: ProfilePatch): Promise<User> {
    return (await this.users.updateProfile(userId, patch))!;
  }
}
