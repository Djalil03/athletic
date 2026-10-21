import { programCycle, type CyclePhase, type Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { CATALOG_READER, type CatalogReader } from '../domain/catalog-reader.port.js';
import { TRAINING_UNIT_OF_WORK, type TrainingUnitOfWork } from '../domain/repositories.js';

/** What history needs to know about a programme a workout belonged to. */
export interface ProgramContext {
  /** Phase of a week by core's cycle outline; null outside the cycle. */
  phaseAt(block: number | null, week: number | null): CyclePhase | null;
  sessionName(sessionId: Id | null): string | null;
}

/** Loads the user's programmes (and their templates) once for a page of history. */
@Injectable()
export class ProgramContexts {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
  ) {}

  async load(
    userId: Id,
    userProgramIds: readonly (Id | null)[],
    locale: Locale,
  ): Promise<Map<Id, ProgramContext>> {
    const ids = [...new Set(userProgramIds.filter((id): id is Id => id !== null))];
    const contexts = new Map<Id, ProgramContext>();
    await Promise.all(
      ids.map(async (id) => {
        const userProgram = await this.uow.userPrograms.findOwned(userId, id);
        const template = userProgram
          ? await this.catalog.programTemplate(userProgram.programId, locale)
          : null;
        if (!userProgram || !template) return;
        const cycle = programCycle(template, userProgram.variant);
        const names = new Map(template.sessions.map((s) => [s.id, s.name]));
        contexts.set(id, {
          phaseAt: (block, week) =>
            block === null || week === null
              ? null
              : (cycle[block * template.weeksPerBlock + week]?.phase ?? null),
          sessionName: (sessionId) => (sessionId ? (names.get(sessionId) ?? null) : null),
        });
      }),
    );
    return contexts;
  }
}
