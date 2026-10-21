import type { Locale } from '@athletic/core';
import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { RequestLocale } from '../../../../shared/http/locale.js';
import { GetOneRepMaxHistory } from '../../application/get-one-rep-max-history.use-case.js';
import { ListBodyMetrics } from '../../application/list-body-metrics.use-case.js';
import { ListProgressExercises } from '../../application/list-progress-exercises.use-case.js';
import { GetWorkout, ListWorkouts } from '../../application/list-workouts.use-case.js';
import {
  BodyMetricDto,
  BodyMetricsQueryDto,
  OneRepMaxHistoryQueryDto,
  OneRepMaxPointDto,
  ProgressExerciseDto,
  WorkoutHistoryDto,
  WorkoutHistoryItemDto,
  WorkoutsQueryDto,
} from './progress.dto.js';

/**
 * The user's history for the progress screen (task 003); the writes stay in TrainingController.
 * The application views have exactly the response DTO shapes, so no mapping step is needed.
 */
@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class ProgressController {
  constructor(
    private readonly oneRepMaxHistory: GetOneRepMaxHistory,
    private readonly progressExercises: ListProgressExercises,
    private readonly bodyMetrics: ListBodyMetrics,
    private readonly workouts: ListWorkouts,
    private readonly workout: GetWorkout,
  ) {}

  @Get('progress/exercises')
  @ApiOkResponse({ type: [ProgressExerciseDto] })
  listProgressExercises(
    @CurrentUser() user: AuthUser,
    @RequestLocale() locale: Locale,
  ): Promise<ProgressExerciseDto[]> {
    return this.progressExercises.execute(user.id, locale);
  }

  @Get('progress/one-rep-max')
  @ApiOkResponse({ type: [OneRepMaxPointDto], description: 'Oldest first' })
  getOneRepMaxHistory(
    @CurrentUser() user: AuthUser,
    @Query() query: OneRepMaxHistoryQueryDto,
    @RequestLocale() locale: Locale,
  ): Promise<OneRepMaxPointDto[]> {
    return this.oneRepMaxHistory.execute(user.id, query.exerciseId, locale);
  }

  @Get('body-metrics')
  @ApiOkResponse({ type: [BodyMetricDto], description: 'One value per day, oldest first' })
  listBodyMetrics(
    @CurrentUser() user: AuthUser,
    @Query() query: BodyMetricsQueryDto,
  ): Promise<BodyMetricDto[]> {
    return this.bodyMetrics.execute(user.id, query);
  }

  @Get('workouts/:workoutId')
  @ApiOkResponse({ type: WorkoutHistoryItemDto, description: 'One workout, to correct it' })
  getWorkout(
    @CurrentUser() user: AuthUser,
    @Param('workoutId', ParseUUIDPipe) workoutId: string,
    @RequestLocale() locale: Locale,
  ): Promise<WorkoutHistoryItemDto> {
    return this.workout.execute(user.id, workoutId, locale);
  }

  @Get('workouts')
  @ApiOkResponse({ type: WorkoutHistoryDto, description: 'Newest first' })
  listWorkouts(
    @CurrentUser() user: AuthUser,
    @Query() query: WorkoutsQueryDto,
    @RequestLocale() locale: Locale,
  ): Promise<WorkoutHistoryDto> {
    return this.workouts.execute(
      user.id,
      { cursor: query.cursor, limit: query.limit ?? 20 },
      locale,
    );
  }
}
