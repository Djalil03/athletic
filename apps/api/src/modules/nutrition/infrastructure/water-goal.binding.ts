import type { Provider } from '@nestjs/common';
import { GetMe } from '../../identity/index.js';
import { WATER_GOAL_READER, type WaterGoalReader } from '../domain/ports.js';

/** The WaterGoalReader port over the identity module's profile. */
export const waterGoalProvider: Provider = {
  provide: WATER_GOAL_READER,
  inject: [GetMe],
  useFactory: (me: GetMe): WaterGoalReader => ({
    ownGoalMl: async (userId) => (await me.execute(userId)).waterGoalMl,
  }),
};
