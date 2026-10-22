import { isOneRepMaxRule, programCycle, type Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import {
  CATALOG_READER,
  type CatalogReader,
  type ExerciseInfo,
  type ProgramTemplate,
  type TemplateSlot,
} from '../domain/catalog-reader.port.js';
import {
  checkDecisions,
  oneRepMaxAfterDecision,
  previewDecision,
  type CycleReview,
} from '../domain/cycle-review.js';
import {
  BodyweightRequiredError,
  ReviewAlreadyDecidedError,
  UserProgramNotFoundError,
} from '../domain/errors.js';
import { TRAINING_UNIT_OF_WORK, type TrainingUnitOfWork } from '../domain/repositories.js';
import type { UserProgram } from '../domain/user-program.js';
import { previousOneRepMaxes } from './cycle-reviewer.js';
import type { CycleReviewResultView, CycleReviewView } from './views.js';

const slotOf = (template: ProgramTemplate, review: CycleReview): TemplateSlot | undefined =>
  template.sessions.flatMap((s) => s.exercises).find((e) => e.id === review.sessionExerciseId);

/** What both use cases need about the lifts of a review. */
async function context(
  catalog: CatalogReader,
  uow: Pick<TrainingUnitOfWork, 'bodyMetrics' | 'reviews'>,
  userProgram: UserProgram,
  reviews: readonly CycleReview[],
  locale: Locale,
) {
  const [template, exercises, bodyweight, decided] = await Promise.all([
    catalog.programTemplate(userProgram.programId, locale),
    catalog.exercisesByIds(
      reviews.map((r) => r.exerciseId),
      locale,
    ),
    uow.bodyMetrics.latest(userProgram.userId),
    uow.reviews.decided(userProgram.id),
  ]);
  // Templates in use are never deleted (user_programs references them).
  const program = template!;
  const previous = previousOneRepMaxes(decided);
  const lift = (r: CycleReview) => {
    const slotRule = slotOf(program, r)?.rules[userProgram.variant];
    // Only a 1RM rule is reviewed (a weight rule has no wave, task 031).
    const rule = slotRule && isOneRepMaxRule(slotRule) ? slotRule : null;
    const exercise: ExerciseInfo | undefined = exercises.get(r.exerciseId);
    return { rule, exercise, previousOneRepMax: previous.get(r.exerciseId) ?? null };
  };
  return { template: program, bodyweight, lift };
}

/**
 * The wave review waiting for a decision (task 010): per main lift the facts, the recommendation
 * and each option with what it does to the heaviest week. Null when nothing waits.
 */
@Injectable()
export class GetCycleReview {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
  ) {}

  async execute(userId: Id, locale: Locale): Promise<CycleReviewView | null> {
    const userProgram = await this.uow.userPrograms.findActive(userId);
    if (!userProgram) return null;
    const pending = await this.uow.reviews.pending(userProgram.id);
    if (pending.length === 0) return null;
    const { template, bodyweight, lift } = await context(
      this.catalog,
      this.uow,
      userProgram,
      pending,
      locale,
    );
    return {
      userProgramId: userProgram.id,
      block: pending[0].block,
      weeksPerBlock: template.weeksPerBlock,
      cycle: programCycle(template, userProgram.variant),
      exercises: pending.map((r) => {
        const { rule, exercise, previousOneRepMax } = lift(r);
        return {
          exerciseId: r.exerciseId,
          name: exercise?.name ?? '',
          bodyweightLoaded: exercise?.bodyweightLoaded ?? false,
          wave: rule?.type === 'repWave',
          facts: r.facts,
          recommended: r.recommended,
          reason: r.reason,
          options: r.options,
          oneRepMax: r.oneRepMaxBefore,
          previews: r.options.map((increment) =>
            rule && exercise
              ? previewDecision({
                  rule,
                  oneRepMax: r.oneRepMaxBefore,
                  increment,
                  exercise,
                  bodyweight,
                  previousOneRepMax,
                })
              : { increment, week: null, topWeekLoadBefore: null, topWeekLoadAfter: null },
          ),
        };
      }),
    };
  }
}

/**
 * The athlete's decision for every lift of the review, all at once (SPEC R8): the 1RM that makes
 * the heaviest week exactly `increment` heavier, a history point with source review, the choice
 * on the review row — one transaction, under the programme row lock, so a repeat gets 409.
 */
@Injectable()
export class DecideCycleReview {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
  ) {}

  async execute(
    userId: Id,
    decisions: readonly { exerciseId: Id; increment: number }[],
    locale: Locale,
  ): Promise<CycleReviewResultView> {
    const active = await this.uow.userPrograms.findActive(userId);
    if (!active) throw new UserProgramNotFoundError();

    return this.uow.transaction(async (repos) => {
      const userProgram = await repos.userPrograms.lockOwned(userId, active.id);
      if (!userProgram) throw new UserProgramNotFoundError();
      const pending = await repos.reviews.pending(userProgram.id);
      if (pending.length === 0) throw new ReviewAlreadyDecidedError();
      const chosen = checkDecisions(pending, decisions);
      const { bodyweight, lift } = await context(this.catalog, repos, userProgram, pending, locale);

      const exercises: CycleReviewResultView['exercises'] = [];
      for (const r of pending) {
        const increment = chosen.get(r.exerciseId)!;
        const { rule, exercise, previousOneRepMax } = lift(r);
        if (increment > 0 && exercise?.bodyweightLoaded && bodyweight === null) {
          throw new BodyweightRequiredError();
        }
        const after =
          rule && exercise
            ? oneRepMaxAfterDecision({
                rule,
                oneRepMax: r.oneRepMaxBefore,
                increment,
                exercise,
                bodyweight,
                previousOneRepMax,
              })
            : r.oneRepMaxBefore;
        if (after !== null && after !== r.oneRepMaxBefore) {
          await repos.oneRepMaxes.upsert(userId, r.exerciseId, after, {
            source: 'review',
            reviewId: r.id,
          });
        }
        await repos.reviews.decide(r.id, { chosen: increment, by: 'user', oneRepMaxAfter: after });
        exercises.push({
          exerciseId: r.exerciseId,
          name: exercise?.name ?? '',
          chosen: increment,
          oneRepMaxBefore: r.oneRepMaxBefore,
          oneRepMaxAfter: after,
        });
      }
      return { block: pending[0].block, exercises };
    });
  }
}
