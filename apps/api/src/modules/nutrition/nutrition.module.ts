import { Module } from '@nestjs/common';
import { TrainingModule } from '../training/index.js';
import {
  CreateOwnFood,
  DeleteOwnFood,
  FindFoodByBarcode,
  OpenFoodFactsBudget,
  GetFood,
  SearchFoods,
  UpdateOwnFood,
} from './application/food.use-cases.js';
import { NutritionProfiles } from './application/nutrition-profile.use-cases.js';
import {
  FOOD_REPOSITORY,
  NUTRITION_PROFILE_REPOSITORY,
  OPEN_FOOD_FACTS_API,
} from './domain/ports.js';
import { bodyWeightProvider } from './infrastructure/body-weight.binding.js';
import { DrizzleFoodRepository } from './infrastructure/drizzle-food.repository.js';
import { HttpOpenFoodFactsApi } from './infrastructure/open-food-facts.api.js';
import { DrizzleNutritionProfileRepository } from './infrastructure/drizzle-nutrition-profile.repository.js';
import { FoodsController } from './interface/http/foods.controller.js';
import { NutritionController } from './interface/http/nutrition.controller.js';

/** «Питание»: the profile and the targets (039), foods and their search (040); the diary comes next. */
@Module({
  imports: [TrainingModule],
  controllers: [NutritionController, FoodsController],
  providers: [
    { provide: NUTRITION_PROFILE_REPOSITORY, useClass: DrizzleNutritionProfileRepository },
    bodyWeightProvider,
    { provide: FOOD_REPOSITORY, useClass: DrizzleFoodRepository },
    { provide: OPEN_FOOD_FACTS_API, useClass: HttpOpenFoodFactsApi },
    NutritionProfiles,
    SearchFoods,
    GetFood,
    CreateOwnFood,
    UpdateOwnFood,
    DeleteOwnFood,
    OpenFoodFactsBudget,
    FindFoodByBarcode,
  ],
})
export class NutritionModule {}
