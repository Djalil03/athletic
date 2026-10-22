import type { Id } from '../../../shared/kernel/index.js';

/** What training needs from the athlete's profile. The identity module implements it. */
export interface AthleteSettings {
  /** The weight step of dumbbells and kettlebells, kg per hand (task 032). */
  dumbbellStep(userId: Id): Promise<number>;
}

export const ATHLETE_SETTINGS = Symbol('AthleteSettings');
