import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { ProgramNotFoundError } from '../domain/errors.js';
import { PROGRAM_REPOSITORY, type ProgramRepository } from '../domain/ports.js';
import { ExerciseLookup } from './exercise-lookup.js';
import { exerciseIdsOf, toDetailView, type ProgramDetailView } from './views.js';

@Injectable()
export class GetProgram {
  constructor(
    @Inject(PROGRAM_REPOSITORY) private readonly programs: ProgramRepository,
    private readonly exercises: ExerciseLookup,
  ) {}

  /** The admin also sees drafts (unpublished, task 033). */
  async execute(
    userId: Id,
    idOrSlug: string,
    locale: Locale,
    admin = false,
  ): Promise<ProgramDetailView> {
    const program = await this.programs.findVisible(userId, idOrSlug, admin);
    if (!program) throw new ProgramNotFoundError();
    const byId = await this.exercises.byIds(exerciseIdsOf(program), locale);
    return toDetailView(program, byId, locale);
  }
}
