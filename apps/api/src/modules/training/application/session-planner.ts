import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import {
  CATALOG_READER,
  type CatalogReader,
  type ProgramTemplate,
} from '../domain/catalog-reader.port.js';
import { ProgramHasNoSessionsError } from '../domain/errors.js';
import type { TrainingRepositories } from '../domain/repositories.js';
import { previousOneRepMaxes } from './cycle-reviewer.js';
import { SessionPlan } from '../domain/session-plan.js';
import type { UserProgram } from '../domain/user-program.js';

/** Loads what a plan is made of and builds it. Used for "today" and again when logging. */
@Injectable()
export class SessionPlanner {
  constructor(@Inject(CATALOG_READER) private readonly catalog: CatalogReader) {}

  async plan(
    userProgram: UserProgram,
    locale: Locale,
    repos: TrainingRepositories,
  ): Promise<{ plan: SessionPlan; template: ProgramTemplate }> {
    const template = await this.catalog.programTemplate(userProgram.programId, locale);
    if (!template) throw new ProgramHasNoSessionsError();
    const session = userProgram.currentSession(template);

    const ids = SessionPlan.exerciseIds(session);
    const [exercises, oneRepMaxes, bodyweight, decided] = await Promise.all([
      this.catalog.exercisesByIds(ids, locale),
      repos.oneRepMaxes.forExercises(userProgram.userId, ids),
      repos.bodyMetrics.latest(userProgram.userId),
      repos.reviews.decided(userProgram.id),
    ]);
    // A variant without a method (should not happen: programmes are validated) changes nothing.
    const method = template.progression[userProgram.variant] ?? { type: 'none' };
    const plan = SessionPlan.build({
      userProgram,
      session,
      exercises,
      oneRepMaxes,
      bodyweight,
      method,
      previousOneRepMaxes: previousOneRepMaxes(decided),
    });
    return { plan, template };
  }
}
