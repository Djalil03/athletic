import { nominativeReadings, splitDryWords, type Locale } from '@athletic/core';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { Clock } from '../../training/index.js';
import { InvalidTextError } from '../domain/errors.js';
import {
  basicItems,
  MEAL_PARSE,
  resolveMealItem,
  type MealItem,
  type ParsedFood,
} from '../domain/meal-parse.js';
import {
  AI_LIMITS,
  FOOD_REPOSITORY,
  MEAL_PARSER,
  type AiLimits,
  type FoodRepository,
  type MealParser,
} from '../domain/ports.js';
import type { Food } from '../domain/food.js';
import { toFoodView } from './food.use-cases.js';

export interface MealParseView {
  /** ai — the model read it; basic — the phrase was split by its words (SPEC app-v2 N4). */
  mode: 'ai' | 'basic';
  items: ParsedFood[];
}

/**
 * POST /me/nutrition/parse (task 055, SPEC app-v2 N4–N5): the model reads the phrase into items
 * — within the limits, else, or on any failure, the basic reading — and each item is looked up
 * in the base: its values from there, the model's estimate when it is not there. The log has the
 * provider, the time, the count and the mode — never the user's words.
 */
@Injectable()
export class ParseMeal {
  private readonly log = new Logger('MealParse');

  constructor(
    @Inject(MEAL_PARSER) private readonly parser: MealParser | null,
    @Inject(AI_LIMITS) private readonly limits: AiLimits,
    @Inject(FOOD_REPOSITORY) private readonly foods: FoodRepository,
    private readonly clock: Clock,
  ) {}

  async execute(userId: Id, text: string, locale: Locale, date?: string): Promise<MealParseView> {
    const phrase = text.trim();
    if (!phrase || phrase.length > MEAL_PARSE.maxText) throw new InvalidTextError();
    const started = Date.now();
    let mode: MealParseView['mode'] = 'basic';
    let items: MealItem[] | null = null;
    // Counted only when going to the model; the day is the client's (task 058).
    if (this.parser && (await this.limits.take(userId, this.clock.localToday(date), minuteNow()))) {
      items = await this.parser.parse(phrase, locale).catch(() => null);
      if (items) mode = 'ai';
    }
    items ??= basicItems(phrase);
    const parsed = await Promise.all(items.map((i) => this.lookUp(userId, locale, i)));
    this.log.log(
      `provider=${this.parser?.provider ?? 'none'} mode=${mode} items=${String(parsed.length)} ms=${String(Date.now() - started)}`,
    );
    return { mode, items: parsed };
  }

  /**
   * The base food of a line (task 065): the name as said and as its nominative («риса» → «рис») —
   * the one the base knows by name wins; then dry or cooked: a food that has both is the cooked
   * one, the dry one only when the phrase says «сухой / сырой / крупа»; the other form comes
   * along, for a tap to switch to it.
   */
  private async lookUp(userId: Id, locale: Locale, item: MealItem): Promise<ParsedFood> {
    const { name, dry } = splitDryWords(item.name);
    let found = await this.best(userId, locale, name);
    // «сухое молоко» is a food of its own: a dry word that took nothing paired is no dry word.
    if (dry && !found?.food.form) found = (await this.best(userId, locale, item.name)) ?? found;
    let food = found?.food ?? null;
    let other: Food | null = null;
    if (food?.form && food.counterpartId) {
      const pair = await this.foods.findVisible(userId, food.counterpartId);
      if (pair?.form && pair.form !== food.form) {
        const wanted = dry ? 'dry' : 'cooked';
        if (food.form !== wanted) [food, other] = [pair, food];
        else other = pair;
      }
    }
    const view = (f: Food) => toFoodView(f, userId, locale).name;
    return resolveMealItem(
      item,
      food
        ? { food, name: view(food), alternative: other ? { food: other, name: view(other) } : null }
        : null,
    );
  }

  /** The best food for a name or a nominative reading of it: a good enough one, exact first. */
  private async best(userId: Id, locale: Locale, name: string) {
    const readings = [name, ...nominativeReadings(name)];
    const matches = await Promise.all(readings.map((r) => this.foods.bestMatch(userId, locale, r)));
    const good = matches.filter(
      (m): m is NonNullable<typeof m> => m !== null && m.similarity >= MEAL_PARSE.matchSimilarity,
    );
    // The name as said first, then its readings: the first of the exact ones, else the closest.
    return (
      good.find((m) => m.exact) ??
      good.reduce<(typeof good)[number] | null>(
        (top, m) => (!top || m.similarity > top.similarity ? m : top),
        null,
      )
    );
  }
}

/** The minute it is now, UTC — the key of the global limit. */
const minuteNow = () => new Date().toISOString().slice(0, 16);
