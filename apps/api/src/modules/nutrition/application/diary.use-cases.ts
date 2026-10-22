import {
  againstTargets,
  nutrientsOf,
  sumNutrients,
  type DefaultMeal,
  type Locale,
  type MeasureKey,
  type Nutrients,
} from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { Clock } from '../../training/index.js';
import {
  assertDiaryDate,
  assertHistoryRange,
  planMeals,
  resolveAmount,
  type EntryAmount,
  type FoodEntry,
  type Meal,
  type MealDraft,
} from '../domain/diary.js';
import {
  ClientIdReusedError,
  CopySameDayError,
  EntryNotFoundError,
  FoodNotFoundError,
  MealNotFoundError,
  ProfileRequiredError,
  WeightRequiredError,
} from '../domain/errors.js';
import {
  DIARY_REPOSITORY,
  FOOD_REPOSITORY,
  type DiaryRepository,
  type FoodRepository,
} from '../domain/ports.js';
import { toFoodView, type FoodView } from './food.use-cases.js';
import { NutritionProfiles } from './nutrition-profile.use-cases.js';

export interface EntryView {
  id: Id;
  mealId: Id;
  food: FoodView;
  grams: number;
  measureKey: MeasureKey | null;
  measureAmount: number | null;
  /** As it was when written (SPEC nutrition 8). */
  nutrients: Nutrients;
}

export interface MealView {
  id: Id;
  key: DefaultMeal | null;
  name: string | null;
  hidden: boolean;
  position: number;
}

export interface DayMealView extends MealView {
  entries: EntryView[];
  total: Nutrients;
}

export interface DayView {
  date: string;
  /** The shown meals, and a hidden one when it has entries of this day. */
  meals: DayMealView[];
  total: Nutrients;
  /** The targets of the day (039); null without the questionnaire or a body weight. */
  targets: Nutrients | null;
  /** Eaten − targets: positive = over («+120 ккал»), negative = still to eat. */
  against: Nutrients | null;
  /** Why there are no targets. */
  targetsMissing: 'profile_required' | 'weight_required' | null;
}

const mealView = (m: Meal): MealView => ({
  id: m.id,
  key: m.key,
  name: m.name,
  hidden: m.hidden,
  position: m.position,
});

/** Entries with their foods in the user's language; a food hidden since keeps its name. */
async function entryViews(
  foods: FoodRepository,
  entries: readonly FoodEntry[],
  userId: Id,
  locale: Locale,
): Promise<EntryView[]> {
  const byId = new Map(
    (await foods.byIds([...new Set(entries.map((e) => e.foodId))])).map((f) => [f.id, f]),
  );
  return entries.map((e) => ({
    id: e.id,
    mealId: e.mealId,
    food: toFoodView(byId.get(e.foodId)!, userId, locale),
    grams: e.grams,
    measureKey: e.measureKey,
    measureAmount: e.measureAmount,
    nutrients: e.nutrients,
  }));
}

/** GET /me/nutrition/days/:date: the meals with their entries and totals, against the targets. */
@Injectable()
export class GetDay {
  constructor(
    @Inject(DIARY_REPOSITORY) private readonly diary: DiaryRepository,
    @Inject(FOOD_REPOSITORY) private readonly foods: FoodRepository,
    private readonly profiles: NutritionProfiles,
    private readonly clock: Clock,
  ) {}

  async execute(userId: Id, date: string, locale: Locale): Promise<DayView> {
    assertDiaryDate(date, this.clock.utcToday(), false);
    const [meals, entries] = await Promise.all([
      this.diary.meals(userId),
      this.diary.entriesOn(userId, date),
    ]);
    const views = await entryViews(this.foods, entries, userId, locale);
    const dayMeals = meals
      .filter((m) => !m.hidden || entries.some((e) => e.mealId === m.id))
      .map((m) => {
        const mine = views.filter((e) => e.mealId === m.id);
        return { ...mealView(m), entries: mine, total: sumNutrients(mine.map((e) => e.nutrients)) };
      });
    const total = sumNutrients(dayMeals.map((m) => m.total));
    let targets: Nutrients | null = null;
    let targetsMissing: DayView['targetsMissing'] = null;
    try {
      const t = await this.profiles.targets(userId, date);
      targets = { kcal: t.kcal, protein: t.protein, fat: t.fat, carbs: t.carbs };
    } catch (e) {
      if (e instanceof ProfileRequiredError) targetsMissing = 'profile_required';
      else if (e instanceof WeightRequiredError) targetsMissing = 'weight_required';
      else throw e;
    }
    return {
      date,
      meals: dayMeals,
      total,
      targets,
      against: targets && againstTargets(total, targets),
      targetsMissing,
    };
  }
}

export interface AddEntryInput {
  clientId: string;
  date: string;
  mealId: Id;
  foodId: Id;
  amount: EntryAmount;
  confirm: boolean;
}

/** A shown meal of the athlete, or 404 meal_not_found. */
async function shownMeal(diary: DiaryRepository, userId: Id, mealId: Id): Promise<Meal> {
  const meal = (await diary.meals(userId)).find((m) => m.id === mealId && !m.hidden);
  if (!meal) throw new MealNotFoundError();
  return meal;
}

/**
 * POST /me/nutrition/entries: the grams from the amount, the nutrients worked out here. A repeat
 * with the same clientId writes nothing and answers the same; the key on another entry is 409.
 */
@Injectable()
export class AddEntry {
  constructor(
    @Inject(DIARY_REPOSITORY) private readonly diary: DiaryRepository,
    @Inject(FOOD_REPOSITORY) private readonly foods: FoodRepository,
    private readonly clock: Clock,
  ) {}

  async execute(
    userId: Id,
    input: AddEntryInput,
    locale: Locale,
  ): Promise<{ view: EntryView; created: boolean }> {
    assertDiaryDate(input.date, this.clock.utcToday(), true);
    const food = await this.foods.findVisible(userId, input.foodId);
    if (!food) throw new FoodNotFoundError();
    await shownMeal(this.diary, userId, input.mealId);
    const amount = resolveAmount(food, input.amount, input.confirm);
    const { entry, created } = await this.diary.addEntry(userId, {
      date: input.date,
      mealId: input.mealId,
      foodId: food.id,
      ...amount,
      nutrients: nutrientsOf(food, amount.grams),
      clientId: input.clientId,
      copiedFrom: null,
    });
    if (!created && (entry.foodId !== input.foodId || entry.date !== input.date))
      throw new ClientIdReusedError();
    const [view] = await entryViews(this.foods, [entry], userId, locale);
    return { view: view, created };
  }
}

export interface UpdateEntryInput {
  amount?: EntryAmount;
  mealId?: Id;
  confirm: boolean;
}

/**
 * PATCH /me/nutrition/entries/:id: the amount or the meal. A new amount scales the entry's own
 * snapshot — the food as it is now does not come into it (SPEC nutrition 8).
 */
@Injectable()
export class UpdateEntry {
  constructor(
    @Inject(DIARY_REPOSITORY) private readonly diary: DiaryRepository,
    @Inject(FOOD_REPOSITORY) private readonly foods: FoodRepository,
    private readonly clock: Clock,
  ) {}

  async execute(userId: Id, id: Id, input: UpdateEntryInput, locale: Locale): Promise<EntryView> {
    const entry = await this.diary.entry(userId, id);
    if (!entry) throw new EntryNotFoundError();
    assertDiaryDate(entry.date, this.clock.utcToday(), true);
    if (input.mealId) await shownMeal(this.diary, userId, input.mealId);
    let changed: Pick<FoodEntry, 'grams' | 'measureKey' | 'measureAmount' | 'nutrients'> = entry;
    if (input.amount) {
      const [food] = await this.foods.byIds([entry.foodId]);
      const amount = resolveAmount(food, input.amount, input.confirm);
      const per100 = scale(entry.nutrients, 100 / entry.grams);
      changed = { ...amount, nutrients: nutrientsOf(per100, amount.grams) };
    }
    const updated = { ...entry, ...changed, mealId: input.mealId ?? entry.mealId };
    await this.diary.updateEntry(id, updated);
    const [view] = await entryViews(this.foods, [updated], userId, locale);
    return view;
  }
}

const scale = (n: Nutrients, k: number): Nutrients => ({
  kcal: n.kcal * k,
  protein: n.protein * k,
  fat: n.fat * k,
  carbs: n.carbs * k,
});

/** DELETE /me/nutrition/entries/:id. */
@Injectable()
export class DeleteEntry {
  constructor(@Inject(DIARY_REPOSITORY) private readonly diary: DiaryRepository) {}

  async execute(userId: Id, id: Id): Promise<void> {
    if (!(await this.diary.entry(userId, id))) throw new EntryNotFoundError();
    await this.diary.deleteEntry(id);
  }
}

/**
 * POST /me/nutrition/days/:date/copy: «Повторить вчерашний завтрак» — the entries of another day
 * (one meal or all) with their snapshots. Each source entry is copied to a date once, so a
 * second tap adds nothing.
 */
@Injectable()
export class CopyDay {
  constructor(
    @Inject(DIARY_REPOSITORY) private readonly diary: DiaryRepository,
    private readonly day: GetDay,
    private readonly clock: Clock,
  ) {}

  async execute(
    userId: Id,
    date: string,
    input: { fromDate: string; mealId?: Id },
    locale: Locale,
  ): Promise<{ copied: number; day: DayView }> {
    const today = this.clock.utcToday();
    assertDiaryDate(date, today, true);
    assertDiaryDate(input.fromDate, today, false);
    if (input.fromDate === date) throw new CopySameDayError();
    if (input.mealId) await shownMeal(this.diary, userId, input.mealId);
    const copied = await this.diary.copyDay(userId, input.fromDate, date, input.mealId ?? null);
    return { copied, day: await this.day.execute(userId, date, locale) };
  }
}

/** GET /me/nutrition/meals: in order, the hidden ones (kept for past entries) too. */
@Injectable()
export class GetMeals {
  constructor(@Inject(DIARY_REPOSITORY) private readonly diary: DiaryRepository) {}

  async execute(userId: Id): Promise<MealView[]> {
    return (await this.diary.meals(userId)).map(mealView);
  }
}

/** PUT /me/nutrition/meals: the shown meals in order; one left out is removed or hidden. */
@Injectable()
export class SaveMeals {
  constructor(@Inject(DIARY_REPOSITORY) private readonly diary: DiaryRepository) {}

  async execute(userId: Id, drafts: MealDraft[]): Promise<MealView[]> {
    const plan = planMeals(await this.diary.meals(userId), drafts);
    await this.diary.saveMeals(userId, plan);
    return (await this.diary.meals(userId)).map(mealView);
  }
}

/** GET /me/nutrition/history: the totals of the days with entries, for the chart. */
@Injectable()
export class GetHistory {
  constructor(
    @Inject(DIARY_REPOSITORY) private readonly diary: DiaryRepository,
    private readonly clock: Clock,
  ) {}

  async execute(userId: Id, from: string, to: string): Promise<({ date: string } & Nutrients)[]> {
    assertHistoryRange(from, to, this.clock.utcToday());
    return (await this.diary.history(userId, from, to)).map((d) => ({
      date: d.date,
      ...sumNutrients([d.total]),
    }));
  }
}
