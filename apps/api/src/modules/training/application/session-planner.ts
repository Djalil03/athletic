import type { Locale, WeekStatus } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import {
  CATALOG_READER,
  type CatalogReader,
  type ProgramTemplate,
} from '../domain/catalog-reader.port.js';
import { ATHLETE_SETTINGS, type AthleteSettings } from '../domain/athlete-settings.port.js';
import { MY_LIBRARY, type MyLibrary } from '../domain/my-library.port.js';
import { ProgramHasNoSessionsError } from '../domain/errors.js';
import type { TrainingRepositories } from '../domain/repositories.js';
import { previousOneRepMaxes } from './cycle-reviewer.js';
import { SessionPlan } from '../domain/session-plan.js';
import type { UserProgram } from '../domain/user-program.js';

/**
 * Loads what a plan is made of and builds it. Used for "today", for any session of the week and
 * again when logging; the week itself (done, skipped, the hint) comes from `week`.
 */
@Injectable()
export class SessionPlanner {
  constructor(
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
    @Inject(ATHLETE_SETTINGS) private readonly settings: AthleteSettings,
    @Inject(MY_LIBRARY) private readonly library: MyLibrary,
  ) {}

  /**
   * «Моя тренировка» run on its own (task 037): the plan of that session of the athlete's
   * container, with the weights its slots have on the library row (made on first use).
   */
  async myWorkout(
    userId: Id,
    sessionId: Id,
    locale: Locale,
    repos: TrainingRepositories,
    today: string,
  ): Promise<{ userProgram: UserProgram; plan: SessionPlan }> {
    await this.library.get(userId, sessionId); // 404 for anyone else's
    const containerId = await this.library.containerOf(userId);
    const userProgram = await repos.userPrograms.libraryOf(userId, containerId, today);
    const template = await this.template(userProgram, locale);
    const plan = await this.plan(userProgram, template, sessionId, locale, repos);
    return { userProgram, plan };
  }

  /** The programme's template; templates in use are never deleted. */
  async template(userProgram: UserProgram, locale: Locale): Promise<ProgramTemplate> {
    const template = await this.catalog.programTemplate(userProgram.programId, locale);
    if (!template || template.sessions.length === 0) throw new ProgramHasNoSessionsError();
    return template;
  }

  /** The current week: what was done and skipped, the first session to do, a stalled week. */
  async week(
    userProgram: UserProgram,
    template: ProgramTemplate,
    repos: TrainingRepositories,
    today: string,
  ): Promise<WeekStatus> {
    const { block, week } = userProgram.position;
    // One after the other: inside a transaction both go over the same connection anyway.
    const done = await repos.workouts.sessionsDone(userProgram.id, block, week);
    const skipped = await repos.skips.forWeek(userProgram.id, block, week);
    return userProgram.week(template, { done, skipped }, today);
  }

  /** The plan of one session of the template (the caller checks it is open this week). */
  async plan(
    userProgram: UserProgram,
    template: ProgramTemplate,
    sessionId: Id,
    locale: Locale,
    repos: TrainingRepositories,
  ): Promise<SessionPlan> {
    const session = userProgram.session(template, sessionId);
    if (!session) throw new ProgramHasNoSessionsError();

    const ids = SessionPlan.exerciseIds(session, userProgram);
    const [
      exercises,
      oneRepMaxes,
      bodyweight,
      decided,
      lastTimes,
      slotLoads,
      dumbbellStep,
      bestOneRepMaxes,
    ] = await Promise.all([
      this.catalog.exercisesByIds(ids, locale),
      repos.oneRepMaxes.forExercises(userProgram.userId, ids),
      repos.bodyMetrics.latest(userProgram.userId),
      repos.reviews.decided(userProgram.id),
      repos.workouts.lastSets(userProgram.userId, ids),
      repos.slotLoads.forProgram(userProgram.id),
      this.settings.dumbbellStep(userProgram.userId),
      repos.workouts.bestOneRepMaxes(userProgram.userId, ids),
    ]);
    // A variant without a method (should not happen: programmes are validated) changes nothing.
    const method = template.progression[userProgram.variant] ?? { type: 'none' };
    return SessionPlan.build({
      userProgram,
      session,
      exercises,
      oneRepMaxes,
      bodyweight,
      method,
      previousOneRepMaxes: previousOneRepMaxes(decided),
      lastTimes,
      slotLoads,
      dumbbellStep,
      bestOneRepMaxes,
    });
  }
}
