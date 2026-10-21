import type { Locale } from '@athletic/core';
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { RequestLocale } from '../../../../shared/http/locale.js';
import {
  GetWorkoutChanges,
  ListOverrides,
  RememberChanges,
  ResetOverrides,
} from '../../application/program-version.use-cases.js';
import {
  OverrideItemDto,
  RememberChangesDto,
  ResetOverridesDto,
  WorkoutChangeDto,
} from './program-version.dto.js';

/** The athlete's own version of the running programme (task 017, SPEC notebook P1–P3). */
@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class ProgramVersionController {
  constructor(
    private readonly changes: GetWorkoutChanges,
    private readonly remember: RememberChanges,
    private readonly list: ListOverrides,
    private readonly reset: ResetOverrides,
  ) {}

  @Get('workouts/:workoutId/changes')
  @ApiOkResponse({
    type: [WorkoutChangeDto],
    description: 'What the workout changed against its plan, for "Запомнить в программе?"',
  })
  getWorkoutChanges(
    @CurrentUser() user: AuthUser,
    @Param('workoutId', ParseUUIDPipe) workoutId: string,
    @RequestLocale() locale: Locale,
  ): Promise<WorkoutChangeDto[]> {
    return this.changes.execute(user.id, workoutId, locale);
  }

  @Get('program/overrides')
  @ApiOkResponse({ type: [OverrideItemDto] })
  listOverrides(
    @CurrentUser() user: AuthUser,
    @RequestLocale() locale: Locale,
  ): Promise<OverrideItemDto[]> {
    return this.list.execute(user.id, locale);
  }

  @Post('program/overrides')
  @HttpCode(200)
  @ApiOkResponse({ type: [OverrideItemDto], description: 'The version after remembering' })
  rememberChanges(
    @CurrentUser() user: AuthUser,
    @Body() dto: RememberChangesDto,
    @RequestLocale() locale: Locale,
  ): Promise<OverrideItemDto[]> {
    return this.remember.execute(user.id, dto, locale);
  }

  @Post('program/overrides/reset')
  @HttpCode(200)
  @ApiOkResponse({ type: [OverrideItemDto], description: 'The version after the reset' })
  resetOverrides(
    @CurrentUser() user: AuthUser,
    @Body() dto: ResetOverridesDto,
    @RequestLocale() locale: Locale,
  ): Promise<OverrideItemDto[]> {
    return this.reset.execute(user.id, dto.slotIds, locale);
  }
}
