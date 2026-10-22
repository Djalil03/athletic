import {
  ageOn,
  dailyTargets,
  type ActivityLevel,
  type NutritionGoal,
  type Sex,
} from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import { WeightRequiredError } from './errors.js';

/** kcal and grams of protein, fat and carbohydrates for a day. */
export interface Targets {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

/** What the daily targets are worked out from (task 039, SPEC nutrition 4). */
export interface NutritionProfile {
  userId: Id;
  sex: Sex;
  /** Local date. */
  birthDate: string;
  heightCm: number;
  activity: ActivityLevel;
  goal: NutritionGoal;
  /** «Своя норма»: set by hand; the weight does not move it. */
  customTargets: Targets | null;
  /** The body weight when the own targets were set. */
  customWeightKg: number | null;
}

export interface BodyWeight {
  weightKg: number;
  /** Local date. */
  measuredOn: string;
}

export interface DailyTargets extends Targets {
  date: string;
  source: 'custom' | 'calculated';
  /** The weight they were worked out from (the last one on or before the date). */
  basedOnWeight: BodyWeight | null;
  /** Own targets and the weight has changed since: «Вес изменился, обновить норму?». */
  weightChangedSinceCustom: boolean;
}

/**
 * The targets of a day: one's own, or core's dailyTargets from the profile and the last weight on
 * or before that day — a new weight updates them by itself (SPEC nutrition 4, 8).
 */
export function targetsOn(
  profile: NutritionProfile,
  weight: BodyWeight | null,
  date: string,
): DailyTargets {
  if (profile.customTargets)
    return {
      ...profile.customTargets,
      date,
      source: 'custom',
      basedOnWeight: weight,
      weightChangedSinceCustom:
        weight !== null &&
        profile.customWeightKg !== null &&
        weight.weightKg !== profile.customWeightKg,
    };
  if (!weight) throw new WeightRequiredError();
  const t = dailyTargets(
    {
      sex: profile.sex,
      weightKg: weight.weightKg,
      heightCm: profile.heightCm,
      ageYears: ageOn(profile.birthDate, date),
      activity: profile.activity,
    },
    profile.goal,
  );
  return {
    kcal: t.kcal,
    protein: t.proteinG,
    fat: t.fatG,
    carbs: t.carbsG,
    date,
    source: 'calculated',
    basedOnWeight: weight,
    weightChangedSinceCustom: false,
  };
}
