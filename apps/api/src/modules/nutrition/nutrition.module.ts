import { Module } from '@nestjs/common';
import { TrainingModule } from '../training/index.js';
import { NutritionProfiles } from './application/nutrition-profile.use-cases.js';
import { NUTRITION_PROFILE_REPOSITORY } from './domain/ports.js';
import { bodyWeightProvider } from './infrastructure/body-weight.binding.js';
import { DrizzleNutritionProfileRepository } from './infrastructure/drizzle-nutrition-profile.repository.js';
import { NutritionController } from './interface/http/nutrition.controller.js';

/** «Питание»: the profile and the targets (039); foods and the diary come next (040–045). */
@Module({
  imports: [TrainingModule],
  controllers: [NutritionController],
  providers: [
    { provide: NUTRITION_PROFILE_REPOSITORY, useClass: DrizzleNutritionProfileRepository },
    bodyWeightProvider,
    NutritionProfiles,
  ],
})
export class NutritionModule {}
