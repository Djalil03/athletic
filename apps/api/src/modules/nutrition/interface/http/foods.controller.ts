import type { Locale } from '@athletic/core';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { RequestLocale } from '../../../../shared/http/locale.js';
import {
  CreateOwnFood,
  DeleteOwnFood,
  GetFood,
  SearchFoods,
  UpdateOwnFood,
} from '../../application/food.use-cases.js';
import {
  FoodDto,
  FoodPageDto,
  FoodQueryDto,
  OwnFoodInputDto,
  OwnFoodPatchDto,
} from './foods.dto.js';

// The application views have exactly the response DTO shapes, so no mapping step is needed.
/** Foods and dishes (task 040, SPEC nutrition 6): the search, the card and «мои продукты». */
@ApiTags('nutrition')
@ApiBearerAuth()
@Controller()
export class FoodsController {
  constructor(
    private readonly search: SearchFoods,
    private readonly food: GetFood,
    private readonly create: CreateOwnFood,
    private readonly update: UpdateOwnFood,
    private readonly remove: DeleteOwnFood,
  ) {}

  @Get('foods')
  @ApiOkResponse({
    type: FoodPageDto,
    description: 'Mine, our base (read-through first), Open Food Facts; exact, then closer',
  })
  listFoods(
    @CurrentUser() user: AuthUser,
    @Query() query: FoodQueryDto,
    @RequestLocale() locale: Locale,
  ): Promise<FoodPageDto> {
    return this.search.execute(user.id, query, locale);
  }

  @Get('foods/:id')
  @ApiOkResponse({ type: FoodDto, description: '404 food_not_found' })
  getFood(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @RequestLocale() locale: Locale,
  ): Promise<FoodDto> {
    return this.food.execute(user.id, id, locale);
  }

  @Post('me/foods')
  @ApiCreatedResponse({ type: FoodDto, description: '400 invalid_food with field errors' })
  createOwnFood(
    @CurrentUser() user: AuthUser,
    @Body() dto: OwnFoodInputDto,
    @RequestLocale() locale: Locale,
  ): Promise<FoodDto> {
    return this.create.execute(user.id, { ...dto, measures: dto.measures ?? [] }, locale);
  }

  @Patch('me/foods/:id')
  @ApiOkResponse({ type: FoodDto, description: '404 food_not_found; 400 invalid_food' })
  updateOwnFood(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: OwnFoodPatchDto,
    @RequestLocale() locale: Locale,
  ): Promise<FoodDto> {
    return this.update.execute(user.id, id, dto, locale);
  }

  @Delete('me/foods/:id')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '404 food_not_found' })
  deleteOwnFood(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.remove.execute(user.id, id);
  }
}
