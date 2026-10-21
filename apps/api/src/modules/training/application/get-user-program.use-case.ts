import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { CATALOG_READER, type CatalogReader } from '../domain/catalog-reader.port.js';
import { UserProgramNotFoundError } from '../domain/errors.js';
import { TRAINING_UNIT_OF_WORK, type TrainingUnitOfWork } from '../domain/repositories.js';
import type { UserProgramView } from './views.js';

@Injectable()
export class GetUserProgram {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
  ) {}

  async execute(userId: Id, id: Id, locale: Locale): Promise<UserProgramView> {
    const userProgram = await this.uow.userPrograms.findOwned(userId, id);
    if (!userProgram) throw new UserProgramNotFoundError();
    // Templates in use are never deleted (user_programs references them).
    const template = (await this.catalog.programTemplate(userProgram.programId, locale))!;
    return { userProgram, template };
  }
}
