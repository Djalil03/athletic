import {
  kcalMismatch,
  type FoodSource,
  type FoodType,
  type Locale,
  type Measure,
} from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import {
  ADMIN_FOOD_LIMITS,
  checkAdminFood,
  type AdminFoodDraft,
  type AdminFoodFilter,
} from '../domain/admin-food.js';
import { FoodInUseError, FoodNotFoundError, NotAUserFoodError } from '../domain/errors.js';
import type { Food, FoodTranslation } from '../domain/food.js';
import { ADMIN_FOOD_REPOSITORY, type AdminFoodRepository } from '../domain/ports.js';
import { decode, encode } from './food.use-cases.js';

/** A food in the admin area: every source, all its names, whether its kcal match the macros. */
export interface AdminFoodView {
  id: Id;
  slug: string | null;
  type: FoodType;
  source: FoodSource;
  /** source = user: the athlete it belongs to. */
  ownerId: Id | null;
  barcode: string | null;
  brand: string | null;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  measures: Measure[];
  hidden: boolean;
  translations: FoodTranslation[];
  /** The form is checked against it when saved (task 063). */
  updatedAt: string;
  /** 4·P + 4·C + 9·F is more than 15 % off the kcal (core kcalMismatch). */
  mismatch: boolean;
}

export const toAdminFoodView = (f: Food): AdminFoodView => ({
  id: f.id,
  slug: f.slug,
  type: f.type,
  source: f.source,
  ownerId: f.ownerId,
  barcode: f.barcode,
  brand: f.brand,
  kcal: f.kcal,
  protein: f.protein,
  fat: f.fat,
  carbs: f.carbs,
  measures: f.measures,
  hidden: f.hidden,
  translations: f.translations,
  updatedAt: (f.updatedAt ?? new Date(0)).toISOString(),
  mismatch: kcalMismatch(f),
});

export interface AdminFoodPageView {
  items: AdminFoodView[];
  nextCursor: string | null;
  total: number;
}

export type AdminFoodQuery = Omit<AdminFoodFilter, 'offset' | 'limit'> & {
  cursor?: string;
  limit?: number;
};

/** GET /admin/foods: filtered, by the Russian name, a page at a time. */
@Injectable()
export class ListAdminFoods {
  constructor(@Inject(ADMIN_FOOD_REPOSITORY) private readonly foods: AdminFoodRepository) {}

  async execute(q: AdminFoodQuery): Promise<AdminFoodPageView> {
    const offset = q.cursor ? decode(q.cursor) : 0;
    const limit = Math.min(q.limit ?? ADMIN_FOOD_LIMITS.limit, ADMIN_FOOD_LIMITS.maxLimit);
    const { foods, more, total } = await this.foods.list({ ...q, offset, limit });
    return {
      items: foods.map(toAdminFoodView),
      nextCursor: more ? encode(offset + limit) : null,
      total,
    };
  }
}

/** The admin area's food, or 404. */
async function found(foods: AdminFoodRepository, id: Id): Promise<Food> {
  const food = await foods.find(id);
  if (!food) throw new FoodNotFoundError();
  return food;
}

@Injectable()
export class GetAdminFood {
  constructor(@Inject(ADMIN_FOOD_REPOSITORY) private readonly foods: AdminFoodRepository) {}

  async execute(id: Id): Promise<AdminFoodView> {
    return toAdminFoodView(await found(this.foods, id));
  }
}

/** POST /admin/foods: a product or a dish of our own base. */
@Injectable()
export class CreateAdminFood {
  constructor(@Inject(ADMIN_FOOD_REPOSITORY) private readonly foods: AdminFoodRepository) {}

  async execute(draft: AdminFoodDraft): Promise<AdminFoodView> {
    const id = await this.foods.create(checkAdminFood(draft));
    return toAdminFoodView(await found(this.foods, id));
  }
}

/**
 * PUT /admin/foods/:id: the values, measures and names at once. New diary entries count with
 * it, the old ones keep their snapshot (SPEC nutrition 8).
 */
@Injectable()
export class ReplaceAdminFood {
  constructor(@Inject(ADMIN_FOOD_REPOSITORY) private readonly foods: AdminFoodRepository) {}

  async execute(id: Id, draft: AdminFoodDraft, expectedUpdatedAt?: Date): Promise<AdminFoodView> {
    await found(this.foods, id);
    await this.foods.replace(id, checkAdminFood(draft), expectedUpdatedAt);
    return toAdminFoodView(await found(this.foods, id));
  }
}

/** PATCH /admin/foods/:id/translations/:locale: the read-through, one language at a time. */
@Injectable()
export class UpdateFoodTranslation {
  constructor(@Inject(ADMIN_FOOD_REPOSITORY) private readonly foods: AdminFoodRepository) {}

  async execute(
    id: Id,
    locale: Locale,
    t: { name: string; aliases: string[]; status: string },
  ): Promise<AdminFoodView> {
    const food = await found(this.foods, id);
    // Checked as the whole food would be, with this language replaced.
    const input = checkAdminFood({
      ...food,
      translations: [...food.translations.filter((x) => x.locale !== locale), { locale, ...t }],
    });
    const translation = input.translations.find((x) => x.locale === locale);
    if (translation) await this.foods.setTranslation(id, translation);
    return toAdminFoodView(await found(this.foods, id));
  }
}

/** DELETE /admin/foods/:id: only what no diary points at — that is hidden instead (409). */
@Injectable()
export class DeleteAdminFood {
  constructor(@Inject(ADMIN_FOOD_REPOSITORY) private readonly foods: AdminFoodRepository) {}

  async execute(id: Id): Promise<void> {
    await found(this.foods, id);
    const entries = await this.foods.entries(id);
    if (entries > 0) throw new FoodInUseError(entries);
    await this.foods.delete(id);
  }
}

/**
 * POST /admin/foods/:id/publish (as exercises, 028): an athlete's own food into our base, for
 * everyone; its names wait for the read-through. The author's entries keep pointing at it.
 */
@Injectable()
export class PublishFood {
  constructor(@Inject(ADMIN_FOOD_REPOSITORY) private readonly foods: AdminFoodRepository) {}

  async execute(id: Id): Promise<AdminFoodView> {
    const food = await found(this.foods, id);
    if (food.source !== 'user') throw new NotAUserFoodError();
    await this.foods.publish(id);
    return toAdminFoodView(await found(this.foods, id));
  }
}
