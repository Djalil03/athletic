import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { CATALOG_READER, type CatalogReader } from '../domain/catalog-reader.port.js';
import { TRAINING_UNIT_OF_WORK, type TrainingUnitOfWork } from '../domain/repositories.js';
import { assertLocalDate } from '../domain/local-date.js';
import { UserProgram } from '../domain/user-program.js';
import { Clock } from './clock.js';
import { CycleReviewer } from './cycle-reviewer.js';
import { SetOneRepMaxes, type OneRepMaxInput } from './set-one-rep-maxes.use-case.js';
import type { UserProgramView } from './views.js';

export interface StartProgramInput {
  programId: Id;
  variant: string;
  /** The athlete's local date: the start, and the day of the body weight below. */
  startedOn: string;
  /** Needed for weighted pull-ups / dips. */
  bodyweightKg?: number;
  oneRepMaxes?: OneRepMaxInput[];
  /** sessionExerciseId → chosen exerciseId for "of choice" slots. */
  choices?: Record<Id, Id>;
}

/** Starts a programme; one already running is abandoned. All or nothing. */
@Injectable()
export class StartProgram {
  constructor(
    @Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork,
    @Inject(CATALOG_READER) private readonly catalog: CatalogReader,
    private readonly setOneRepMaxes: SetOneRepMaxes,
    private readonly clock: Clock,
    private readonly reviewer: CycleReviewer,
  ) {}

  async execute(userId: Id, input: StartProgramInput, locale: Locale): Promise<UserProgramView> {
    const template = await this.catalog.programTemplate(input.programId, locale);
    UserProgram.assertStartable(template, userId, input.variant);
    assertLocalDate(input.startedOn, this.clock.utcToday());

    const userProgram = await this.uow.transaction(async (repos) => {
      if (input.bodyweightKg) {
        await repos.bodyMetrics.add(userId, input.bodyweightKg, input.startedOn);
      }
      for (const running of await repos.userPrograms.listActive(userId)) {
        running.abandon();
        await repos.userPrograms.save(running);
        // A review of the left programme can no longer be decided (SPEC section 9).
        await this.reviewer.closePending(repos, running.id);
      }
      const created = await repos.userPrograms.create({
        userId,
        programId: input.programId,
        variant: input.variant,
        startedOn: input.startedOn,
        // A choice for an "of choice" slot is an edit of their version from the start.
        overrides: {
          slots: Object.fromEntries(
            Object.entries(input.choices ?? {}).map(([slotId, exerciseId]) => [
              slotId,
              { exerciseId },
            ]),
          ),
          added: [],
        },
      });
      await this.setOneRepMaxes.execute(userId, input.oneRepMaxes ?? [], repos, {
        source: 'initial',
      });
      return created;
    });
    return { userProgram, template: template! };
  }
}
