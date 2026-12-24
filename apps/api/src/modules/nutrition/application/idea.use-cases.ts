import {
  DEFAULT_IDEA_RULES,
  ideaMeal,
  isIdeaProtein,
  isIdeaSide,
  nutrientsOf,
  suggestIdea,
  type Locale,
} from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { Clock } from '../../training/index.js';
import { assertDiaryDate, shift } from '../domain/diary.js';
import { InvalidTimeError } from '../domain/errors.js';
import type { Food } from '../domain/food.js';
import {
  DIARY_REPOSITORY,
  FOOD_REPOSITORY,
  IDEA_DISMISSALS,
  type DiaryRepository,
  type FoodRepository,
  type IdeaDismissals,
} from '../domain/ports.js';
import { GetDay, type MealView } from './diary.use-cases.js';
import { toFoodView, type FoodView } from './food.use-cases.js';

/** The athlete's frequent foods looked at, 30 days back (as «Частое», 054). */
const FREQUENT = { days: 30, take: 20 } as const;
const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface IdeaView {
  remaining: { kcal: number; protein: number };
  items: { food: FoodView; grams: number; kcal: number; protein: number }[];
  kcal: number;
  protein: number;
  /** Where «Добавить» puts it. */
  meal: MealView;
}

/** The usual serving of a food for the idea: its first measure of 100 g or more, else 150 g. */
const portionOf = (f: Food) =>
  f.measures.find((m) => m.key === 'portion')?.grams ??
  f.measures.find((m) => m.grams >= 100)?.grams ??
  150;

/**
 * «Идея под остаток» (task 057, SPEC app-v2 N7, decision 6): from 15:00, with at least 300 kcal and
 * 20 g of protein left and not closed for the day — a source of protein and a side that fit what is
 * left (core suggestIdea). The athlete's frequent foods first; our read-through base when they have
 * none of a kind left — what is in the diary of the day is never offered again (065). Null otherwise.
 */
@Injectable()
export class NutritionIdea {
  constructor(
    @Inject(DIARY_REPOSITORY) private readonly diary: DiaryRepository,
    @Inject(FOOD_REPOSITORY) private readonly foods: FoodRepository,
    @Inject(IDEA_DISMISSALS) private readonly dismissals: IdeaDismissals,
    private readonly days: GetDay,
    private readonly clock: Clock,
  ) {}

  async get(userId: Id, date: string, localTime: string, locale: Locale): Promise<IdeaView | null> {
    if (!HH_MM.test(localTime)) throw new InvalidTimeError();
    assertDiaryDate(date, this.clock.utcToday(), false);
    if (localTime < DEFAULT_IDEA_RULES.from) return null;
    if (await this.dismissals.dismissed(userId, date)) return null;
    const day = await this.days.execute(userId, date, locale);
    if (!day.targets) return null;
    const remaining = {
      kcal: Math.round(day.targets.kcal - day.total.kcal),
      protein: Math.round((day.targets.protein - day.total.protein) * 10) / 10,
    };

    const frequentIds = await this.diary.topFoods(
      userId,
      shift(this.clock.utcToday(), -FREQUENT.days),
      FREQUENT.take,
    );
    // What is in the diary of this day is not an idea (065): neither it, nor its other form.
    const eaten = new Set(day.meals.flatMap((m) => m.entries.map((e) => e.food.id)));
    for (const f of await this.foods.byIds([...eaten]))
      if (f.counterpartId) eaten.add(f.counterpartId);
    const frequent = (await this.foods.byIds(frequentIds)).filter(
      (f) => !f.hidden && !eaten.has(f.id),
    );
    const byFrequency = (a: Food, b: Food) => frequentIds.indexOf(a.id) - frequentIds.indexOf(b.id);
    frequent.sort(byFrequency);
    const base = (await this.foods.ideaBase()).filter((f) => !eaten.has(f.id));
    // The frequent ones of a kind when there are any left, else the base (SPEC: «сначала
    // частые»; what was eaten today does not count as left).
    const pick = (test: (f: Food) => boolean) => {
      const mine = frequent.filter(test);
      return mine.length > 0 ? mine : base.filter(test);
    };
    const asIdea = (f: Food) => ({ ...f, portionGrams: portionOf(f) });
    const idea = suggestIdea({
      remaining,
      proteins: pick((f) => isIdeaProtein(f)).map(asIdea),
      sides: pick((f) => isIdeaSide(f)).map(asIdea),
    });
    if (!idea) return null;

    const meal = ideaMeal(
      day.meals.filter((m) => !m.hidden).map((m) => ({ ...m, empty: m.entries.length === 0 })),
      localTime,
    );
    if (!meal) return null;
    const { entries: _entries, total: _total, empty: _empty, ...mealView } = meal;
    return {
      remaining,
      items: idea.items.map((i) => {
        const n = nutrientsOf(i.food, i.grams);
        return {
          food: toFoodView(i.food, userId, locale),
          grams: i.grams,
          kcal: Math.round(n.kcal),
          protein: Math.round(n.protein * 10) / 10,
        };
      }),
      kcal: idea.kcal,
      protein: idea.protein,
      meal: mealView,
    };
  }

  /** «×»: not again this date. */
  async dismiss(userId: Id, date: string): Promise<void> {
    assertDiaryDate(date, this.clock.utcToday(), false);
    await this.dismissals.dismiss(userId, date);
  }
}
