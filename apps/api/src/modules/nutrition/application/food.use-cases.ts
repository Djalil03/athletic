import type { FoodSource, FoodType, Locale, Measure } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import { pickTranslation, type Id } from '../../../shared/kernel/index.js';
import {
  FoodNotFoundError,
  InvalidBarcodeError,
  InvalidCursorError,
  TryLaterError,
} from '../domain/errors.js';
import {
  checkOwnFood,
  FOOD_SEARCH_SETTINGS,
  dishOf,
  type Food,
  type FoodIngredient,
  type FoodScope,
  type OwnFoodDraft,
} from '../domain/food.js';
import { BARCODE, offProduct, OFF_SETTINGS, RequestBudget } from '../domain/off-product.js';
import {
  DIARY_REPOSITORY,
  FOOD_REPOSITORY,
  OPEN_FOOD_FACTS_API,
  type DiaryRepository,
  type FoodRepository,
  type OpenFoodFactsApi,
} from '../domain/ports.js';

/** A food as the search and the card show it, in the user's language. */
export interface FoodView {
  id: Id;
  type: FoodType;
  source: FoodSource;
  name: string;
  brand: string | null;
  barcode: string | null;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  measures: Measure[];
  /** Of the shown name: a machine draft until read through. */
  translationStatus: 'machine' | 'reviewed';
  /** The user's own food. */
  own: boolean;
  /** In the user's diary of the last 30 days (the search only). */
  recent: boolean;
  /** Where the data comes from, to be shown with it: Open Food Facts asks for it (ODbL). */
  attribution: Attribution | null;
  /** «Моё блюдо» on its card (task 056): what it is made of; null elsewhere. */
  ingredients: { foodId: Id; name: string; grams: number }[] | null;
}

export interface Attribution {
  name: string;
  license: string;
  url: string;
}

export const OPEN_FOOD_FACTS_ATTRIBUTION: Attribution = {
  name: 'Open Food Facts',
  license: 'ODbL',
  url: 'https://world.openfoodfacts.org',
};

export interface FoodPageView {
  items: FoodView[];
  nextCursor: string | null;
}

export interface FoodSearchInput {
  query?: string;
  type?: FoodType;
  scope?: FoodScope;
  cursor?: string;
  limit?: number;
}

export function toFoodView(f: Food, userId: Id, locale: Locale, recent = false): FoodView {
  const t = pickTranslation(f.translations, locale);
  return {
    id: f.id,
    type: f.type,
    source: f.source,
    name: t?.name ?? '',
    brand: f.brand,
    barcode: f.barcode,
    kcal: f.kcal,
    protein: f.protein,
    fat: f.fat,
    carbs: f.carbs,
    measures: f.measures,
    translationStatus: t?.status ?? 'reviewed',
    own: f.ownerId === userId,
    recent,
    attribution: f.source === 'off' ? OPEN_FOOD_FACTS_ATTRIBUTION : null,
    ingredients: null,
  };
}

/** The cursor is opaque to clients: base64url of the offset into the ranked list. */
export const encode = (offset: number) =>
  Buffer.from(JSON.stringify({ o: offset })).toString('base64url');
export function decode(cursor: string): number {
  try {
    const { o } = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as { o: unknown };
    if (typeof o === 'number' && Number.isInteger(o) && o >= 0) return o;
  } catch {
    // falls through
  }
  throw new InvalidCursorError();
}

/**
 * GET /foods (task 040, SPEC nutrition 6): mine, our base, Open Food Facts, a page at a time.
 * «Мои недавние» go first once the diary exists (042).
 */
@Injectable()
export class SearchFoods {
  constructor(@Inject(FOOD_REPOSITORY) private readonly foods: FoodRepository) {}

  async execute(userId: Id, input: FoodSearchInput, locale: Locale): Promise<FoodPageView> {
    const offset = input.cursor ? decode(input.cursor) : 0;
    const limit = Math.min(
      input.limit ?? FOOD_SEARCH_SETTINGS.limit,
      FOOD_SEARCH_SETTINGS.maxLimit,
    );
    const { foods, recent, more } = await this.foods.search(userId, locale, {
      query: input.query ?? null,
      type: input.type ?? null,
      scope: input.scope ?? 'all',
      offset,
      limit,
    });
    return {
      items: foods.map((f) => toFoodView(f, userId, locale, recent.includes(f.id))),
      nextCursor: more ? encode(offset + limit) : null,
    };
  }
}

/** GET /foods/:id: the card. Someone else's own food is «not found». */
@Injectable()
export class GetFood {
  constructor(@Inject(FOOD_REPOSITORY) private readonly foods: FoodRepository) {}

  async execute(userId: Id, id: Id, locale: Locale): Promise<FoodView> {
    const f = await this.foods.findVisible(userId, id);
    if (!f) throw new FoodNotFoundError();
    const view = toFoodView(f, userId, locale);
    if (!f.ingredients?.length) return view;
    // The card of a dish of one's own shows what it is made of (056).
    const parts = new Map(
      (await this.foods.byIds(f.ingredients.map((i) => i.foodId))).map((p) => [p.id, p]),
    );
    return {
      ...view,
      ingredients: f.ingredients.map((i) => {
        const part = parts.get(i.foodId);
        return {
          foodId: i.foodId,
          name: part ? toFoodView(part, userId, locale).name : '',
          grams: i.grams,
        };
      }),
    };
  }
}

/** POST /me/foods: «мой продукт», seen only by its author. */
@Injectable()
export class CreateOwnFood {
  constructor(
    @Inject(FOOD_REPOSITORY) private readonly foods: FoodRepository,
    private readonly card: GetFood,
  ) {}

  async execute(userId: Id, input: OwnFoodDraft, locale: Locale): Promise<FoodView> {
    const { estimate = false, ...draft } = input;
    if (estimate) {
      // «Примерно» of the same name again: the food made the first time (058).
      const made = await this.foods.findOwnEstimate(userId, draft.name);
      if (made) return this.card.execute(userId, made.id, locale);
    }
    const id = await this.foods.createOwn(
      userId,
      locale,
      draft.ingredients?.length
        ? await this.dish(userId, draft.name, draft.ingredients)
        : { ...checkOwnFood(draft), source: estimate ? 'estimate' : 'user' },
    );
    return this.card.execute(userId, id, locale);
  }

  /** «Моё блюдо» (056): its parts must be foods the athlete sees; the values are worked out. */
  private async dish(userId: Id, name: string, ingredients: readonly FoodIngredient[]) {
    const parts = await Promise.all(
      ingredients.map(async (i) => {
        const food = await this.foods.findVisible(userId, i.foodId);
        if (!food) throw new FoodNotFoundError();
        return { food, grams: i.grams };
      }),
    );
    return dishOf(name, parts);
  }
}

/** PATCH /me/foods/:id: what is left out stays as it was. */
@Injectable()
export class UpdateOwnFood {
  constructor(
    @Inject(FOOD_REPOSITORY) private readonly foods: FoodRepository,
    private readonly card: GetFood,
  ) {}

  async execute(
    userId: Id,
    id: Id,
    patch: Partial<OwnFoodDraft>,
    locale: Locale,
  ): Promise<FoodView> {
    const current = await this.foods.findOwn(userId, id);
    if (!current) throw new FoodNotFoundError();
    const input = checkOwnFood({
      name: patch.name ?? pickTranslation(current.translations, locale)?.name ?? '',
      kcal: patch.kcal ?? current.kcal,
      protein: patch.protein ?? current.protein,
      fat: patch.fat ?? current.fat,
      carbs: patch.carbs ?? current.carbs,
      measures: patch.measures ?? current.measures,
    });
    // Its values corrected by the athlete: no longer the model's guess (058).
    const corrected =
      current.source === 'estimate' &&
      (['kcal', 'protein', 'fat', 'carbs'] as const).some((k) => input[k] !== current[k]);
    await this.foods.updateOwn(id, locale, { ...input, ...(corrected && { source: 'user' }) });
    return this.card.execute(userId, id, locale);
  }
}

/**
 * DELETE /me/foods/:id. One the diary points at is hidden instead: gone from the search and the
 * card, its entries keep their name and snapshot (SPEC nutrition 6).
 */
@Injectable()
export class DeleteOwnFood {
  constructor(
    @Inject(FOOD_REPOSITORY) private readonly foods: FoodRepository,
    @Inject(DIARY_REPOSITORY) private readonly diary: DiaryRepository,
  ) {}

  async execute(userId: Id, id: Id): Promise<void> {
    if (!(await this.foods.findOwn(userId, id))) throw new FoodNotFoundError();
    if (await this.diary.foodUsed(id)) await this.foods.hideOwn(id);
    else await this.foods.deleteOwn(id);
  }
}

/** The name Open Food Facts has for a product: Russian first, as offProduct takes it. */
const offName = (raw: Record<string, unknown>): string | null => {
  const name = [raw.product_name_ru, raw.product_name].find(
    (v): v is string => typeof v === 'string' && v.trim() !== '',
  );
  return name?.trim() ?? null;
};

/** The server's budget of Open Food Facts requests (one per process: the API runs as one). */
@Injectable()
export class OpenFoodFactsBudget {
  private readonly budget = new RequestBudget(OFF_SETTINGS.requestsPerMinute, 60_000);

  take(): boolean {
    return this.budget.take(Date.now());
  }
}

/**
 * GET /foods/barcode/:code (task 041): from the table at once; one we do not know is asked of
 * Open Food Facts within the budget and kept when it has the nutrients.
 */
@Injectable()
export class FindFoodByBarcode {
  constructor(
    @Inject(FOOD_REPOSITORY) private readonly foods: FoodRepository,
    @Inject(OPEN_FOOD_FACTS_API) private readonly api: OpenFoodFactsApi,
    private readonly budget: OpenFoodFactsBudget,
  ) {}

  async execute(userId: Id, code: string, locale: Locale): Promise<FoodView> {
    if (!BARCODE.test(code)) throw new InvalidBarcodeError();
    const known = await this.foods.findByBarcode(code);
    if (known) return toFoodView(known, userId, locale);
    if (!this.budget.take()) throw new TryLaterError();
    let raw: Record<string, unknown> | null;
    try {
      raw = await this.api.product(code);
    } catch {
      throw new TryLaterError();
    }
    if (!raw) throw new FoodNotFoundError({ offFound: false });
    const product = offProduct((key) => (key === 'code' ? code : raw[key]));
    if (typeof product === 'string')
      throw new FoodNotFoundError({ offFound: true, name: offName(raw) });
    await this.foods.saveOff([product], new Date());
    const saved = await this.foods.findByBarcode(code);
    // Edited in the admin area and hidden meanwhile: as if it were not there.
    if (!saved) throw new FoodNotFoundError({ offFound: true, name: offName(raw) });
    return toFoodView(saved, userId, locale);
  }
}
