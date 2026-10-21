import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import { pickTranslation, type Id } from '../../../shared/kernel/index.js';
import { PROGRAM_REPOSITORY, type ProgramRepository } from '../domain/ports.js';
import type { ProgramHeader, SessionSlot } from '../domain/program.js';
import { ExerciseLookup } from './exercise-lookup.js';
import type { ExerciseView } from './views.js';

/** A programme template with names resolved for one language, as other modules read it. */
export interface ProgramTemplateView extends Pick<
  ProgramHeader,
  'id' | 'slug' | 'ownerId' | 'variants' | 'weeksPerBlock' | 'blocks' | 'progression'
> {
  name: string;
  sessions: { id: Id; key: string; position: number; name: string; exercises: SessionSlot[] }[];
}

/**
 * What the catalogue offers other modules: the training module binds its CatalogReader port to
 * this service. Visibility is not checked here — callers decide (a running programme stays
 * readable).
 */
@Injectable()
export class CatalogReaderService {
  constructor(
    @Inject(PROGRAM_REPOSITORY) private readonly programs: ProgramRepository,
    private readonly exercises: ExerciseLookup,
  ) {}

  exercisesByIds(ids: readonly Id[], locale: Locale): Promise<Map<Id, ExerciseView>> {
    return this.exercises.byIds(ids, locale);
  }

  async programTemplate(id: Id, locale: Locale): Promise<ProgramTemplateView | null> {
    const p = await this.programs.findById(id);
    if (!p) return null;
    return {
      id: p.id,
      slug: p.slug,
      name: pickTranslation(p.translations, locale)?.name ?? p.slug,
      ownerId: p.ownerId,
      variants: p.variants,
      weeksPerBlock: p.weeksPerBlock,
      blocks: p.blocks,
      progression: p.progression,
      sessions: p.sessions.map((s) => ({
        id: s.id,
        key: s.key,
        position: s.position,
        name: pickTranslation(s.translations, locale)?.name ?? s.key,
        exercises: s.exercises,
      })),
    };
  }
}
