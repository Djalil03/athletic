import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { USER_REPOSITORY, type UserRepository } from '../domain/ports.js';
import type { User } from '../domain/user.js';

@Injectable()
export class GetMe {
  constructor(@Inject(USER_REPOSITORY) private readonly users: UserRepository) {}

  /** The token's user exists unless deleted meanwhile; then the request fails with 500, as before. */
  async execute(userId: Id): Promise<User> {
    return (await this.users.findById(userId))!;
  }
}
