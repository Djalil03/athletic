import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { PROGRAM_REPOSITORY, type ProgramRepository } from '../domain/ports.js';
import { toSummaryView, type ProgramSummaryView } from './views.js';

/** Author and base programmes for everyone, custom ones only for their owner. */
@Injectable()
export class ListPrograms {
  constructor(@Inject(PROGRAM_REPOSITORY) private readonly programs: ProgramRepository) {}

  async execute(userId: Id, locale: Locale): Promise<ProgramSummaryView[]> {
    const rows = await this.programs.listVisible(userId);
    return rows.map((p) => toSummaryView(p, locale, p.sessionCount));
  }
}
