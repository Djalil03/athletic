import { Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import type { ProgramTemplate } from '../domain/catalog-reader.port.js';
import { buildCycleReview, reviewedSlots, type CycleReview } from '../domain/cycle-review.js';
import type { TrainingRepositories } from '../domain/repositories.js';
import type { UserProgram } from '../domain/user-program.js';

/** The 1RM before the last increment of each lift (the latest decided review that added one). */
export function previousOneRepMaxes(decided: readonly CycleReview[]): Map<Id, number> {
  const previous = new Map<Id, number>();
  for (const r of decided) {
    if (r.chosen !== null && r.chosen > 0 && r.oneRepMaxBefore !== null) {
      previous.set(r.exerciseId, r.oneRepMaxBefore);
    }
  }
  return previous;
}

/**
 * Creates and closes wave reviews; runs inside the caller's transaction (LogWorkout,
 * StartProgram). Task 010, SPEC R4 and R9.
 */
@Injectable()
export class CycleReviewer {
  /**
   * After the session that moved the programme into a new block: one review per main lift of a
   * waveReview variant, with the facts of the block that ended. Not when the programme finished.
   */
  async afterBlock(
    repos: TrainingRepositories,
    userProgram: UserProgram,
    template: ProgramTemplate,
    finishedBlock: number,
  ): Promise<void> {
    const method = template.progression[userProgram.variant];
    if (method?.type !== 'waveReview' || !userProgram.isActive) return;
    const slots = reviewedSlots(template, userProgram);
    if (slots.length === 0) return;

    const [workouts, oneRepMaxes, decided] = await Promise.all([
      repos.workouts.forBlock(userProgram.id, finishedBlock),
      repos.oneRepMaxes.forExercises(
        userProgram.userId,
        slots.map((s) => s.exerciseId),
      ),
      repos.reviews.decided(userProgram.id),
    ]);
    const lastChosen = new Map(
      decided.filter((r) => r.block === finishedBlock - 1).map((r) => [r.exerciseId, r.chosen]),
    );
    await repos.reviews.insert(
      slots.map((reviewed) =>
        buildCycleReview({
          userProgram,
          template,
          method,
          reviewed,
          block: finishedBlock,
          workouts,
          oneRepMax: oneRepMaxes.get(reviewed.exerciseId) ?? null,
          lastChosen: lastChosen.get(reviewed.exerciseId) ?? null,
        }),
      ),
    );
  }

  /**
   * A review not decided by the time the next block starts (or the programme is left) is closed
   * as "keep" (auto): no increment without the athlete's yes (R9).
   */
  closePending(repos: TrainingRepositories, userProgramId: Id): Promise<number> {
    return repos.reviews.closePending(userProgramId);
  }
}
