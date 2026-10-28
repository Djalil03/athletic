import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { ProgramNotFoundError } from '../domain/errors.js';
import {
  PROGRAM_REPOSITORY,
  PROGRAM_RUNS,
  type ProgramRepository,
  type ProgramRuns,
} from '../domain/ports.js';
import { ExerciseLookup } from './exercise-lookup.js';
import { exerciseIdsOf, toDetailView, type ProgramDetailView } from './views.js';

@Injectable()
export class GetProgram {
  constructor(
    @Inject(PROGRAM_REPOSITORY) private readonly programs: ProgramRepository,
    @Inject(PROGRAM_RUNS) private readonly runs: ProgramRuns,
    private readonly exercises: ExerciseLookup,
  ) {}

  /**
   * The admin also sees drafts (unpublished, task 033). A programme taken out of the catalogue
   * stays open to whoever runs or ran it (046); to the rest it is «not found».
   */
  async execute(
    userId: Id,
    idOrSlug: string,
    locale: Locale,
    admin = false,
  ): Promise<ProgramDetailView> {
    let program = await this.programs.findVisible(userId, idOrSlug, admin);
    if (!program) {
      const unpublished = await this.programs.findSharedByIdOrSlug(idOrSlug);
      if (unpublished && (await this.runs.ranBy(userId, unpublished.id))) program = unpublished;
    }
    if (!program) throw new ProgramNotFoundError();
    const byId = await this.exercises.byIds(exerciseIdsOf(program), locale);
    return toDetailView(program, byId, locale);
  }
}
