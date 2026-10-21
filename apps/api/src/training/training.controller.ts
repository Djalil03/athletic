import type { Locale } from '@athletic/core';
import { Body, Controller, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../shared/http/auth.js';
import { RequestLocale } from '../shared/http/locale.js';
import {
  BodyMetricInputDto,
  LogWorkoutDto,
  OneRepMaxDto,
  OneRepMaxInputDto,
  StartProgramDto,
  TodayDto,
  UserProgramDto,
  WorkoutResultDto,
} from './training.dto.js';
import { TrainingService } from './training.service.js';

@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class TrainingController {
  constructor(private readonly training: TrainingService) {}

  @Post('body-metrics')
  @HttpCode(204)
  addBodyMetric(@CurrentUser() user: AuthUser, @Body() dto: BodyMetricInputDto): Promise<void> {
    return this.training.addBodyMetric(user.id, dto.weightKg, dto.measuredOn);
  }

  @Get('one-rep-maxes')
  @ApiOkResponse({ type: [OneRepMaxDto] })
  listOneRepMaxes(@CurrentUser() user: AuthUser): Promise<OneRepMaxDto[]> {
    return this.training.listOneRepMaxes(user.id);
  }

  @Put('one-rep-maxes')
  @ApiOkResponse({ type: [OneRepMaxDto] })
  async setOneRepMax(
    @CurrentUser() user: AuthUser,
    @Body() dto: OneRepMaxInputDto,
  ): Promise<OneRepMaxDto[]> {
    await this.training.setOneRepMaxes(user.id, [dto]);
    return this.training.listOneRepMaxes(user.id);
  }

  @Post('programs')
  @ApiOkResponse({ type: UserProgramDto })
  startProgram(
    @CurrentUser() user: AuthUser,
    @Body() dto: StartProgramDto,
    @RequestLocale() locale: Locale,
  ): Promise<UserProgramDto> {
    return this.training.startProgram(user.id, dto, locale);
  }

  @Get('programs/active')
  @ApiOkResponse({ type: UserProgramDto, description: 'null when no programme is running' })
  activeProgram(
    @CurrentUser() user: AuthUser,
    @RequestLocale() locale: Locale,
  ): Promise<UserProgramDto | null> {
    return this.training.activeProgram(user.id, locale);
  }

  @Get('programs/:id')
  @ApiOkResponse({ type: UserProgramDto })
  getUserProgram(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @RequestLocale() locale: Locale,
  ): Promise<UserProgramDto> {
    return this.training.getUserProgram(user.id, id, locale);
  }

  @Get('today')
  @ApiOkResponse({ type: TodayDto, description: 'null when no programme is running' })
  getToday(
    @CurrentUser() user: AuthUser,
    @RequestLocale() locale: Locale,
  ): Promise<TodayDto | null> {
    return this.training.today(user.id, locale);
  }

  @Post('workouts')
  @ApiOkResponse({ type: WorkoutResultDto })
  logWorkout(
    @CurrentUser() user: AuthUser,
    @Body() dto: LogWorkoutDto,
    @RequestLocale() locale: Locale,
  ): Promise<WorkoutResultDto> {
    return this.training.logWorkout(user.id, dto, locale);
  }
}
