import { nutrientsOf, type Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { Clock } from '../../training/index.js';
import { shift } from '../domain/diary.js';
import { FoodNotFoundError, MealNotFoundError, PinNotFoundError } from '../domain/errors.js';
import type { Food } from '../domain/food.js';
import { FREQUENT, frequentOf, type FoodPin, type PastAmount } from '../domain/frequent.js';
import {
  DIARY_REPOSITORY,
  FOOD_PIN_REPOSITORY,
  FOOD_REPOSITORY,
  type DiaryRepository,
  type FoodPinRepository,
  type FoodRepository,
} from '../domain/ports.js';
import { toFoodView, type FoodView } from './food.use-cases.js';

export interface FrequentView extends PastAmount {
  food: FoodView;
  pinId: Id | null;
  /** Of the amount, by the food as it is now. */
  kcal: number;
}

/** A pinned food never written: one of its measure, or 100 g. */
const defaultAmount = (food: Food): PastAmount => {
  const measure = food.measures[0];
  return measure
    ? { grams: measure.grams, measureKey: measure.key, measureAmount: 1 }
    : { grams: 100, measureKey: null, measureAmount: null };
};

/**
 * «Частое» under a meal (task 054, SPEC app-v2 N1): its pins, then the three foods written into
 * it most in 30 days, each with last time's amount — a tap adds it with POST /entries as is.
 */
@Injectable()
export class Frequent {
  constructor(
    @Inject(DIARY_REPOSITORY) private readonly diary: DiaryRepository,
    @Inject(FOOD_REPOSITORY) private readonly foods: FoodRepository,
    @Inject(FOOD_PIN_REPOSITORY) private readonly pinsRepo: FoodPinRepository,
    private readonly clock: Clock,
  ) {}

  async list(userId: Id, mealId: Id, locale: Locale): Promise<FrequentView[]> {
    await this.ownMeal(userId, mealId);
    const [entries, pins] = await Promise.all([
      this.diary.mealEntriesSince(userId, mealId, shift(this.clock.utcToday(), -FREQUENT.days)),
      this.pinsRepo.pins(userId, mealId),
    ]);
    const written = new Set(entries.map((e) => e.foodId));
    const latest = await this.diary.latestEntries(
      userId,
      pins.filter((p) => !written.has(p.foodId)).map((p) => p.foodId),
    );
    const items = frequentOf(entries, pins, latest);
    const foods = new Map(
      (await this.foods.byIds(items.map((i) => i.foodId))).map((f) => [f.id, f]),
    );
    return items.flatMap((i) => {
      const food = foods.get(i.foodId);
      // A food hidden since (one's own, taken out of the search) drops out.
      if (!food || food.hidden) return [];
      const amount = i.amount ?? defaultAmount(food);
      return [
        {
          food: toFoodView(food, userId, locale),
          pinId: i.pinId,
          ...amount,
          kcal: Math.round(nutrientsOf(food, amount.grams).kcal),
        },
      ];
    });
  }

  async pin(userId: Id, mealId: Id, foodId: Id): Promise<FoodPin> {
    await this.ownMeal(userId, mealId);
    if (!(await this.foods.findVisible(userId, foodId))) throw new FoodNotFoundError();
    return this.pinsRepo.add(userId, mealId, foodId);
  }

  async unpin(userId: Id, pinId: Id): Promise<void> {
    if (!(await this.pinsRepo.remove(userId, pinId))) throw new PinNotFoundError();
  }

  private async ownMeal(userId: Id, mealId: Id): Promise<void> {
    const meal = (await this.diary.meals(userId)).find((m) => m.id === mealId && !m.hidden);
    if (!meal) throw new MealNotFoundError();
  }
}
