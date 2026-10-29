import type { Locale } from '@athletic/core';
import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { RequestLocale } from '../../../../shared/http/locale.js';
import { GetExerciseHistory } from '../../application/get-exercise-history.use-case.js';
import { GetOneRepMaxHistory } from '../../application/get-one-rep-max-history.use-case.js';
import { ListBodyMetrics } from '../../application/list-body-metrics.use-case.js';
import { ListProgressExercises } from '../../application/list-progress-exercises.use-case.js';
import { GetWorkout, ListWorkouts } from '../../application/list-workouts.use-case.js';
import {
  GetTrainingCalendar,
  GetTrainingSummary,
} from '../../application/training-summary.use-cases.js';
import {
  BodyMetricDto,
  BodyMetricsQueryDto,
  CalendarQueryDto,
  ExerciseHistoryDto,
  OneRepMaxHistoryQueryDto,
  OneRepMaxPointDto,
  ProgressExerciseDto,
  SummaryQueryDto,
  TrainingCalendarDto,
  TrainingSummaryDto,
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
    private readonly exerciseHistory: GetExerciseHistory,
    private readonly summary: GetTrainingSummary,
    private readonly calendar: GetTrainingCalendar,
  ) {}

  @Get('summary')
  @ApiOkResponse({ type: TrainingSummaryDto, description: '«За месяц» of the home screen' })
  getSummary(
    @CurrentUser() user: AuthUser,
    @Query() query: SummaryQueryDto,
  ): Promise<TrainingSummaryDto> {
    return this.summary.execute(user.id, query.period, query.date);
  }

  @Get('calendar')
  @ApiOkResponse({ type: TrainingCalendarDto, description: 'Days with workouts' })
  async getCalendar(
    @CurrentUser() user: AuthUser,
    @Query() query: CalendarQueryDto,
  ): Promise<TrainingCalendarDto> {
    return { dates: await this.calendar.execute(user.id, query.from, query.to) };
  }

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

  @Get('exercises/:exerciseId/history')
  @ApiOkResponse({ type: ExerciseHistoryDto, description: '«Моя история» of the exercise card' })
  async getExerciseHistory(
    @CurrentUser() user: AuthUser,
    @Param('exerciseId', ParseUUIDPipe) exerciseId: string,
  ): Promise<ExerciseHistoryDto> {
    const h = await this.exerciseHistory.execute(user.id, exerciseId);
    return { ...h, last: h.last && { ...h.last, sets: [...h.last.sets] } };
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
