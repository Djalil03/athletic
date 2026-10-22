import { Module } from '@nestjs/common';
import { TrainingModule } from '../training/index.js';
import {
  CreateAdminFood,
  DeleteAdminFood,
  GetAdminFood,
  ListAdminFoods,
  PublishFood,
  ReplaceAdminFood,
  UpdateFoodTranslation,
} from './application/admin-food.use-cases.js';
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
  ADMIN_FOOD_REPOSITORY,
  DIARY_REPOSITORY,
  FOOD_REPOSITORY,
  NUTRITION_PROFILE_REPOSITORY,
  OPEN_FOOD_FACTS_API,
} from './domain/ports.js';
import { bodyWeightProvider } from './infrastructure/body-weight.binding.js';
import { DrizzleAdminFoodRepository } from './infrastructure/drizzle-admin-food.repository.js';
import { DrizzleDiaryRepository } from './infrastructure/drizzle-diary.repository.js';
import { DrizzleFoodRepository } from './infrastructure/drizzle-food.repository.js';
import { HttpOpenFoodFactsApi } from './infrastructure/open-food-facts.api.js';
import { DrizzleNutritionProfileRepository } from './infrastructure/drizzle-nutrition-profile.repository.js';
import { AdminFoodsController } from './interface/http/admin-foods.controller.js';
import { DiaryController } from './interface/http/diary.controller.js';
import { FoodsController } from './interface/http/foods.controller.js';
import { NutritionController } from './interface/http/nutrition.controller.js';

/** «Питание»: the profile and the targets (039), foods and their search (040), Open Food Facts (041), the diary (042), the admin area (045). */
@Module({
  imports: [TrainingModule],
  controllers: [NutritionController, FoodsController, DiaryController, AdminFoodsController],
  providers: [
    { provide: NUTRITION_PROFILE_REPOSITORY, useClass: DrizzleNutritionProfileRepository },
    bodyWeightProvider,
    { provide: FOOD_REPOSITORY, useClass: DrizzleFoodRepository },
    { provide: DIARY_REPOSITORY, useClass: DrizzleDiaryRepository },
    { provide: ADMIN_FOOD_REPOSITORY, useClass: DrizzleAdminFoodRepository },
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
    ListAdminFoods,
    GetAdminFood,
    CreateAdminFood,
    ReplaceAdminFood,
    UpdateFoodTranslation,
    DeleteAdminFood,
    PublishFood,
  ],
})
export class NutritionModule {}
