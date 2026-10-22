import { parseRuleError, validateNutritionProfile } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { Clock } from '../../training/index.js';
import { InvalidProfileError, ProfileRequiredError } from '../domain/errors.js';
import {
  targetsOn,
  type DailyTargets,
  type NutritionProfile,
  type Targets,
} from '../domain/nutrition-profile.js';
import {
  BODY_WEIGHT_READER,
  NUTRITION_PROFILE_REPOSITORY,
  type BodyWeightReader,
  type NutritionProfileRepository,
} from '../domain/ports.js';

export type NutritionProfileInput = Omit<
  NutritionProfile,
  'userId' | 'customWeightKg' | 'sex' | 'activity' | 'goal'
> & {
  sex: string;
  activity: string;
  goal: string;
};

/** core's paths use proteinG / fatG / carbsG; the API's field names are protein / fat / carbs. */
const API_PATH: Record<string, string> = {
  'customTargets.proteinG': 'customTargets.protein',
  'customTargets.fatG': 'customTargets.fat',
  'customTargets.carbsG': 'customTargets.carbs',
};

@Injectable()
export class NutritionProfiles {
  constructor(
    @Inject(NUTRITION_PROFILE_REPOSITORY) private readonly profiles: NutritionProfileRepository,
    @Inject(BODY_WEIGHT_READER) private readonly weights: BodyWeightReader,
    private readonly clock: Clock,
  ) {}

  get(userId: Id): Promise<NutritionProfile | null> {
    return this.profiles.find(userId);
  }

  /**
   * The questionnaire, checked by core like the web checks it. Own targets remember the weight
   * they were set at: a new weight then asks to update them instead of changing them.
   */
  async save(userId: Id, input: NutritionProfileInput): Promise<NutritionProfile> {
    const today = this.clock.utcToday();
    const c = input.customTargets;
    const errors = validateNutritionProfile(
      {
        ...input,
        customTargets: c && { kcal: c.kcal, proteinG: c.protein, fatG: c.fat, carbsG: c.carbs },
      },
      today,
    ).map(parseRuleError);
    if (errors.length)
      throw new InvalidProfileError(
        errors.map((e) => ({ ...e, path: API_PATH[e.path] ?? e.path })),
      );
    const current = await this.profiles.find(userId);
    // The same own targets again keep the weight they were set at (and so the reminder).
    const was = current?.customTargets ?? null;
    const sameCustom =
      c !== null &&
      was !== null &&
      (['kcal', 'protein', 'fat', 'carbs'] as const).every((k) => Math.round(c[k]) === was[k]);
    const profile: NutritionProfile = {
      userId,
      sex: input.sex as NutritionProfile['sex'],
      birthDate: input.birthDate,
      heightCm: input.heightCm,
      activity: input.activity as NutritionProfile['activity'],
      goal: input.goal as NutritionProfile['goal'],
      customTargets: c ? roundTargets(c) : null,
      customWeightKg: !c
        ? null
        : sameCustom
          ? (current?.customWeightKg ?? null)
          : ((await this.weights.latestOn(userId, today))?.weightKg ?? null),
    };
    await this.profiles.save(profile);
    return profile;
  }

  /** The targets of a local date (today by default). */
  async targets(userId: Id, date?: string): Promise<DailyTargets> {
    const profile = await this.profiles.find(userId);
    if (!profile) throw new ProfileRequiredError();
    const day = date ?? this.clock.utcToday();
    return targetsOn(profile, await this.weights.latestOn(userId, day), day);
  }
}

const roundTargets = (t: Targets): Targets => ({
  kcal: Math.round(t.kcal),
  protein: Math.round(t.protein),
  fat: Math.round(t.fat),
  carbs: Math.round(t.carbs),
});
