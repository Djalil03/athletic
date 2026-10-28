import type { Locale } from '@athletic/core';
import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { RequestLocale } from '../../../../shared/http/locale.js';
import { NutritionIdea } from '../../application/idea.use-cases.js';
import { IdeaDismissDto, IdeaDto, IdeaQueryDto } from './idea.dto.js';

// The application view has exactly the response DTO shape, so no mapping step is needed.
/** «Идея под остаток» (task 057, SPEC app-v2 N7): a hint for the evening, closed for the day. */
@ApiTags('nutrition')
@ApiBearerAuth()
@Controller('me/nutrition/idea')
export class IdeaController {
  constructor(private readonly idea: NutritionIdea) {}

  @Get()
  @ApiOkResponse({
    type: IdeaDto,
    description: 'null: before 15:00, little left, no targets, closed today or nothing fits',
  })
  getNutritionIdea(
    @CurrentUser() user: AuthUser,
    @Query() query: IdeaQueryDto,
    @RequestLocale() locale: Locale,
  ): Promise<IdeaDto | null> {
    return this.idea.get(user.id, query.date, query.localTime, locale);
  }

  @Post('dismiss')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '«×»: no idea again this date' })
  async dismissNutritionIdea(
    @CurrentUser() user: AuthUser,
    @Body() dto: IdeaDismissDto,
  ): Promise<void> {
    await this.idea.dismiss(user.id, dto.date);
  }
}
