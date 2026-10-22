import type { Id } from '../../../shared/kernel/index.js';
import type { BodyWeight, NutritionProfile } from './nutrition-profile.js';

export interface NutritionProfileRepository {
  find(userId: Id): Promise<NutritionProfile | null>;
  /** Inserts or replaces the athlete's profile. */
  save(profile: NutritionProfile): Promise<void>;
}

/** Body weight lives with training (body_metrics); this module reads it through this port. */
export interface BodyWeightReader {
  latestOn(userId: Id, date: string): Promise<BodyWeight | null>;
}

export const NUTRITION_PROFILE_REPOSITORY = Symbol('NutritionProfileRepository');
export const BODY_WEIGHT_READER = Symbol('BodyWeightReader');
