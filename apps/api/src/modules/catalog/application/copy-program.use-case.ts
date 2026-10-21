import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { PROGRAM_REPOSITORY, type ProgramRepository } from '../domain/ports.js';
import { copySlug } from '../domain/program.js';
import { GetProgram } from './get-program.use-case.js';
import type { ProgramDetailView } from './views.js';

/** Copies any visible programme into the user's own (tier = custom) so they can edit it. */
@Injectable()
export class CopyProgram {
  constructor(
    @Inject(PROGRAM_REPOSITORY) private readonly programs: ProgramRepository,
    private readonly getProgram: GetProgram,
  ) {}

  async execute(userId: Id, idOrSlug: string, locale: Locale): Promise<ProgramDetailView> {
    // Built from the visible detail, so slots copy the exercises that detail resolves.
    const source = await this.getProgram.execute(userId, idOrSlug, locale);
    const id = await this.programs.insertCopy({
      slug: copySlug(source.slug),
      sport: source.sport,
      variants: source.variants,
      weeksPerBlock: source.weeksPerBlock,
      progression: source.progression,
      blocks: source.blocks,
      ownerId: userId,
      sourceProgramId: source.id,
      sessions: source.sessions.map((s) => ({
        sourceSessionId: s.id,
        position: s.position,
        key: s.key,
        exercises: s.exercises.map((e) => ({
          position: e.position,
          role: e.role,
          exerciseId: e.exercise.id,
          alternativeIds: e.alternatives.map((a) => a.id),
          groupId: e.groupId,
          rules: e.rules,
          modifiers: e.modifiers ?? null,
        })),
      })),
    });
    return this.getProgram.execute(userId, id, locale);
  }
}
