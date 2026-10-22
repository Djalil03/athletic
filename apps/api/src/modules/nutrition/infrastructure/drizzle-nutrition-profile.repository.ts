import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { nutritionProfiles } from '../../../shared/db/schema.js';
import type { Id } from '../../../shared/kernel/index.js';
import type { NutritionProfile } from '../domain/nutrition-profile.js';
import type { NutritionProfileRepository } from '../domain/ports.js';

@Injectable()
export class DrizzleNutritionProfileRepository implements NutritionProfileRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async find(userId: Id): Promise<NutritionProfile | null> {
    const row = await this.db.query.nutritionProfiles.findFirst({
      where: eq(nutritionProfiles.userId, userId),
    });
    if (!row) return null;
    return {
      userId: row.userId,
      sex: row.sex,
      birthDate: row.birthDate,
      heightCm: row.heightCm,
      activity: row.activity,
      goal: row.goal,
      customTargets: row.customTargets ?? null,
      customWeightKg: row.customWeightKg,
    };
  }

  async save(p: NutritionProfile): Promise<void> {
    const values = {
      sex: p.sex,
      birthDate: p.birthDate,
      heightCm: p.heightCm,
      activity: p.activity,
      goal: p.goal,
      customTargets: p.customTargets,
      customWeightKg: p.customWeightKg,
      updatedAt: new Date(),
    };
    await this.db
      .insert(nutritionProfiles)
      .values({ userId: p.userId, ...values })
      .onConflictDoUpdate({ target: nutritionProfiles.userId, set: values });
  }
}
