import type { Provider } from '@nestjs/common';
import { GetMe } from '../../identity/index.js';
import { ATHLETE_SETTINGS, type AthleteSettings } from '../domain/athlete-settings.port.js';

/** The AthleteSettings port over the identity module's profile. */
export const athleteSettingsProvider: Provider = {
  provide: ATHLETE_SETTINGS,
  inject: [GetMe],
  useFactory: (me: GetMe): AthleteSettings => ({
    dumbbellStep: async (userId) => (await me.execute(userId)).dumbbellStep,
  }),
};
