import type { Locale } from '@athletic/core';
import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { RequestLocale } from '../../../../shared/http/locale.js';
import { DecideCycleReview, GetCycleReview } from '../../application/cycle-review.use-cases.js';
import { CycleReviewDto, CycleReviewResultDto, DecideCycleReviewDto } from './cycle-review.dto.js';

/**
 * The wave review after a block (task 010). The views have exactly the response DTO shapes, so
 * no mapping step is needed.
 */
@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class CycleReviewController {
  constructor(
    private readonly review: GetCycleReview,
    private readonly decide: DecideCycleReview,
  ) {}

  @Get('cycle-review')
  @ApiOkResponse({ type: CycleReviewDto, description: 'null when no review waits' })
  getCycleReview(
    @CurrentUser() user: AuthUser,
    @RequestLocale() locale: Locale,
  ): Promise<CycleReviewDto | null> {
    return this.review.execute(user.id, locale);
  }

  @Post('cycle-review')
  @HttpCode(200)
  @ApiOkResponse({ type: CycleReviewResultDto })
  decideCycleReview(
    @CurrentUser() user: AuthUser,
    @Body() dto: DecideCycleReviewDto,
    @RequestLocale() locale: Locale,
  ): Promise<CycleReviewResultDto> {
    return this.decide.execute(user.id, dto.decisions, locale);
  }
}
