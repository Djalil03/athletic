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
  Put,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { RequestLocale } from '../../../../shared/http/locale.js';
import { AddBodyMetric } from '../../application/add-body-metric.use-case.js';
import { AdvanceWeek } from '../../application/advance-week.use-case.js';
import { GetActiveProgram } from '../../application/get-active-program.use-case.js';
import { GetLastTime } from '../../application/get-last-time.use-case.js';
import { GetTodayPlan } from '../../application/get-today-plan.use-case.js';
import { GetUserProgram } from '../../application/get-user-program.use-case.js';
import { ListOneRepMaxes } from '../../application/list-one-rep-maxes.use-case.js';
import { LogWorkout, type LogWorkoutInput } from '../../application/log-workout.use-case.js';
import { SetOneRepMaxes } from '../../application/set-one-rep-maxes.use-case.js';
import { StartProgram } from '../../application/start-program.use-case.js';
import { DecideRollback } from '../../application/decide-rollback.use-case.js';
import { DeleteWorkout, EditWorkout } from '../../application/workout-edit.use-cases.js';
import {
  toAdvanceWeekResultDto,
  toOneRepMaxDto,
  toTodayDto,
  toUserProgramDto,
  toWorkoutResultDto,
} from './mappers.js';
import {
  AdvanceWeekDto,
  AdvanceWeekResultDto,
  BodyMetricInputDto,
  EditedWorkoutDto,
  EditWorkoutDto,
  LastTimeDto,
  LogWorkoutDto,
  OneRepMaxDto,
  OneRepMaxInputDto,
  RollbackDecisionDto,
  SlotLoadDto,
  StartProgramDto,
  TodayDto,
  UserProgramDto,
  WorkoutResultDto,
} from './training.dto.js';

@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class TrainingController {
  constructor(
    private readonly bodyMetric: AddBodyMetric,
    private readonly oneRepMaxes: ListOneRepMaxes,
    private readonly setOneRepMaxes: SetOneRepMaxes,
    private readonly start: StartProgram,
    private readonly active: GetActiveProgram,
    private readonly userProgram: GetUserProgram,
    private readonly today: GetTodayPlan,
    private readonly log: LogWorkout,
    private readonly advance: AdvanceWeek,
    private readonly lastTime: GetLastTime,
    private readonly editWorkout: EditWorkout,
    private readonly removeWorkout: DeleteWorkout,
    private readonly rollback: DecideRollback,
  ) {}

  @Post('body-metrics')
  @HttpCode(204)
  addBodyMetric(@CurrentUser() user: AuthUser, @Body() dto: BodyMetricInputDto): Promise<void> {
    return this.bodyMetric.execute(user.id, dto.weightKg, dto.measuredOn);
  }

  @Get('one-rep-maxes')
  @ApiOkResponse({ type: [OneRepMaxDto] })
  async listOneRepMaxes(@CurrentUser() user: AuthUser): Promise<OneRepMaxDto[]> {
    return (await this.oneRepMaxes.execute(user.id)).map(toOneRepMaxDto);
  }

  @Put('one-rep-maxes')
  @ApiOkResponse({ type: [OneRepMaxDto] })
  async setOneRepMax(
    @CurrentUser() user: AuthUser,
    @Body() dto: OneRepMaxInputDto,
  ): Promise<OneRepMaxDto[]> {
    await this.setOneRepMaxes.execute(user.id, [dto]);
    return (await this.oneRepMaxes.execute(user.id)).map(toOneRepMaxDto);
  }

  @Post('programs')
  @ApiOkResponse({ type: UserProgramDto })
  async startProgram(
    @CurrentUser() user: AuthUser,
    @Body() dto: StartProgramDto,
    @RequestLocale() locale: Locale,
  ): Promise<UserProgramDto> {
    return toUserProgramDto(await this.start.execute(user.id, dto, locale));
  }

  @Get('programs/active')
  @ApiOkResponse({ type: UserProgramDto, description: 'null when no programme is running' })
  async activeProgram(
    @CurrentUser() user: AuthUser,
    @RequestLocale() locale: Locale,
  ): Promise<UserProgramDto | null> {
    const view = await this.active.execute(user.id, locale);
    return view ? toUserProgramDto(view) : null;
  }

  @Get('programs/:id')
  @ApiOkResponse({ type: UserProgramDto })
  async getUserProgram(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @RequestLocale() locale: Locale,
  ): Promise<UserProgramDto> {
    return toUserProgramDto(await this.userProgram.execute(user.id, id, locale));
  }

  @Get('today')
  @ApiOkResponse({ type: TodayDto, description: 'null when no programme is running' })
  async getToday(
    @CurrentUser() user: AuthUser,
    @RequestLocale() locale: Locale,
  ): Promise<TodayDto | null> {
    const view = await this.today.execute(user.id, locale);
    return view ? toTodayDto(view) : null;
  }

  @Get('today/sessions/:sessionId')
  @ApiOkResponse({ type: TodayDto, description: 'The plan of any session still open this week' })
  async getTodaySession(
    @CurrentUser() user: AuthUser,
    @Param('sessionId') sessionId: string,
    @RequestLocale() locale: Locale,
  ): Promise<TodayDto> {
    // Without a running programme there is no week: the same 404 as a session not open.
    return toTodayDto((await this.today.execute(user.id, locale, sessionId))!);
  }

  @Post('week/advance')
  @HttpCode(200)
  @ApiOkResponse({
    type: AdvanceWeekResultDto,
    description: 'The sessions left are skipped and the week closes; a repeat changes nothing',
  })
  async advanceWeek(
    @CurrentUser() user: AuthUser,
    @Body() dto: AdvanceWeekDto,
    @RequestLocale() locale: Locale,
  ): Promise<AdvanceWeekResultDto> {
    return toAdvanceWeekResultDto(await this.advance.execute(user.id, dto, locale));
  }

  @Patch('workouts/:workoutId')
  @ApiOkResponse({ type: EditedWorkoutDto })
  async correctWorkout(
    @CurrentUser() user: AuthUser,
    @Param('workoutId', ParseUUIDPipe) workoutId: string,
    @Body() dto: EditWorkoutDto,
    @RequestLocale() locale: Locale,
  ): Promise<EditedWorkoutDto> {
    const edited = await this.editWorkout.execute(user.id, workoutId, dto, locale);
    return { workoutId: edited.workoutId, results: [...edited.results] };
  }

  @Delete('workouts/:workoutId')
  @HttpCode(204)
  deleteWorkout(
    @CurrentUser() user: AuthUser,
    @Param('workoutId', ParseUUIDPipe) workoutId: string,
  ): Promise<void> {
    return this.removeWorkout.execute(user.id, workoutId);
  }

  @Post('slot-loads/:slotId/rollback')
  @HttpCode(200)
  @ApiOkResponse({ type: SlotLoadDto, description: 'The slot’s weight after the answer' })
  async decideRollback(
    @CurrentUser() user: AuthUser,
    @Param('slotId', ParseUUIDPipe) slotId: string,
    @Body() dto: RollbackDecisionDto,
  ): Promise<SlotLoadDto> {
    const load = await this.rollback.execute(user.id, slotId, dto.accept);
    return {
      slotId: load.slotId,
      exerciseId: load.exerciseId,
      load: load.load,
      failuresInRow: load.failuresInRow,
      pendingRollback: load.pendingRollback,
    };
  }

  @Get('exercises/:exerciseId/last')
  @ApiOkResponse({
    type: LastTimeDto,
    description: '"В прошлый раз": the last workout with the exercise; null if never done',
  })
  getLastTime(
    @CurrentUser() user: AuthUser,
    @Param('exerciseId', ParseUUIDPipe) exerciseId: string,
  ): Promise<LastTimeDto | null> {
    return this.lastTime.execute(user.id, exerciseId);
  }

  @Post('workouts')
  @ApiCreatedResponse({ type: WorkoutResultDto, description: 'Recorded' })
  @ApiOkResponse({
    type: WorkoutResultDto,
    description: 'Already recorded under this clientId: nothing written, the same answer again',
  })
  async logWorkout(
    @CurrentUser() user: AuthUser,
    @Body() dto: LogWorkoutDto,
    @RequestLocale() locale: Locale,
    @Res({ passthrough: true }) res: { status(code: number): unknown },
  ): Promise<WorkoutResultDto> {
    // The DTO checks that a programme workout names its programme, session and readiness.
    const input: LogWorkoutInput =
      dto.kind === 'free'
        ? { ...dto, kind: 'free' }
        : {
            ...dto,
            kind: 'program',
            userProgramId: dto.userProgramId!,
            sessionId: dto.sessionId!,
            readiness: dto.readiness!,
          };
    const { view, replayed } = await this.log.execute(user.id, input, locale);
    if (replayed) res.status(200);
    return toWorkoutResultDto(view);
  }
}
