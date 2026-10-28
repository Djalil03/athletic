import type { Locale } from '@athletic/core';
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { RequestLocale } from '../../../../shared/http/locale.js';
import { Frequent } from '../../application/frequent.use-cases.js';
import {
  FoodPinDto,
  FrequentFoodDto,
  FrequentQueryDto,
  PinInputDto,
  PinParamDto,
} from './frequent.dto.js';

// The application views have exactly the response DTO shapes, so no mapping step is needed.
/** «Частое» under a meal and its pins (task 054, SPEC app-v2 N1). */
@ApiTags('nutrition')
@ApiBearerAuth()
@Controller('me/nutrition')
export class FrequentController {
  constructor(private readonly frequent: Frequent) {}

  @Get('frequent')
  @ApiOkResponse({ type: [FrequentFoodDto], description: 'Pinned first, then the most frequent' })
  listFrequentFoods(
    @CurrentUser() user: AuthUser,
    @Query() { mealId }: FrequentQueryDto,
    @RequestLocale() locale: Locale,
  ): Promise<FrequentFoodDto[]> {
    return this.frequent.list(user.id, mealId, locale);
  }

  @Post('pins')
  @ApiCreatedResponse({ type: FoodPinDto, description: 'Pinned already: the same pin' })
  pinFood(@CurrentUser() user: AuthUser, @Body() dto: PinInputDto): Promise<FoodPinDto> {
    return this.frequent.pin(user.id, dto.mealId, dto.foodId);
  }

  @Delete('pins/:id')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '404 pin_not_found' })
  async unpinFood(@CurrentUser() user: AuthUser, @Param() { id }: PinParamDto): Promise<void> {
    await this.frequent.unpin(user.id, id);
  }
}
