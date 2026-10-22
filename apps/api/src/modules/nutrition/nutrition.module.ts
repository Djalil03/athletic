import { Module } from '@nestjs/common';
import { TrainingModule } from '../training/index.js';
import {
  AddEntry,
  CopyDay,
  DeleteEntry,
  GetDay,
  GetHistory,
  GetMeals,
  SaveMeals,
  UpdateEntry,
} from './application/diary.use-cases.js';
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
  DIARY_REPOSITORY,
  FOOD_REPOSITORY,
  NUTRITION_PROFILE_REPOSITORY,
  OPEN_FOOD_FACTS_API,
} from './domain/ports.js';
import { bodyWeightProvider } from './infrastructure/body-weight.binding.js';
import { DrizzleDiaryRepository } from './infrastructure/drizzle-diary.repository.js';
import { DrizzleFoodRepository } from './infrastructure/drizzle-food.repository.js';
import { HttpOpenFoodFactsApi } from './infrastructure/open-food-facts.api.js';
import { DrizzleNutritionProfileRepository } from './infrastructure/drizzle-nutrition-profile.repository.js';
import { DiaryController } from './interface/http/diary.controller.js';
import { FoodsController } from './interface/http/foods.controller.js';
import { NutritionController } from './interface/http/nutrition.controller.js';

/** «Питание»: the profile and the targets (039), foods and their search (040), Open Food Facts (041), the diary (042). */
@Module({
  imports: [TrainingModule],
  controllers: [NutritionController, FoodsController, DiaryController],
  providers: [
    { provide: NUTRITION_PROFILE_REPOSITORY, useClass: DrizzleNutritionProfileRepository },
    bodyWeightProvider,
    { provide: FOOD_REPOSITORY, useClass: DrizzleFoodRepository },
    { provide: DIARY_REPOSITORY, useClass: DrizzleDiaryRepository },
    { provide: OPEN_FOOD_FACTS_API, useClass: HttpOpenFoodFactsApi },
    NutritionProfiles,
    SearchFoods,
    GetFood,
    CreateOwnFood,
    UpdateOwnFood,
    DeleteOwnFood,
    OpenFoodFactsBudget,
    FindFoodByBarcode,
    GetDay,
    AddEntry,
    UpdateEntry,
    DeleteEntry,
    CopyDay,
    GetMeals,
    SaveMeals,
    GetHistory,
  ],
})
export class NutritionModule {}
