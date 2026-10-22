import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { NoPendingRollbackError, UserProgramNotFoundError } from '../domain/errors.js';
import { TRAINING_UNIT_OF_WORK, type TrainingUnitOfWork } from '../domain/repositories.js';
import { SlotLoads, type SlotLoad } from '../domain/slot-load.js';

/**
 * "Снизить до … кг?" answered (task 032, SPEC programs decision 2): yes — the slot goes on with
 * the lower weight; no — with the same one. Under the programme's lock, as logging is.
 */
@Injectable()
export class DecideRollback {
  constructor(@Inject(TRAINING_UNIT_OF_WORK) private readonly uow: TrainingUnitOfWork) {}

  async execute(userId: Id, slotId: Id, accept: boolean): Promise<SlotLoad> {
    return this.uow.transaction(async (repos) => {
      const active = await repos.userPrograms.findActive(userId);
      if (!active) throw new UserProgramNotFoundError();
      await repos.userPrograms.lockOwned(userId, active.id);
      const load = await repos.slotLoads.find(active.id, slotId);
      // A slot without a weight has nothing to roll back either.
      if (!load) throw new NoPendingRollbackError();
      const decided = SlotLoads.decideRollback(load, accept);
      await repos.slotLoads.save(active.id, decided);
      return decided;
    });
  }
}
