import type { Locale } from '@athletic/core';
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { RequestLocale } from '../../../../shared/http/locale.js';
import { ParseMeal } from '../../application/meal-parse.use-case.js';
import { MealParseDto, MealParseInputDto } from './meal-parse.dto.js';

// The application view has exactly the response DTO shape, so no mapping step is needed.
/** Food in words (task 055, SPEC app-v2 N4): the phrase into lines for the diary. */
@ApiTags('nutrition')
@ApiBearerAuth()
@Controller('me/nutrition')
export class MealParseController {
  constructor(private readonly parse: ParseMeal) {}

  @Post('parse')
  @HttpCode(200)
  @ApiOkResponse({ type: MealParseDto, description: '400 invalid_text — empty or over 300' })
  parseMeal(
    @CurrentUser() user: AuthUser,
    @Body() dto: MealParseInputDto,
    @RequestLocale() locale: Locale,
  ): Promise<MealParseDto> {
    return this.parse.execute(user.id, dto.text, dto.locale ?? locale, dto.date);
  }
}
