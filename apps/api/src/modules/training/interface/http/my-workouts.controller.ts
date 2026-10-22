import type { Locale } from '@athletic/core';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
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
  MyPrograms,
  MyWorkouts,
  type MyWorkoutView,
} from '../../application/my-workouts.use-cases.js';
import { toUserProgramDto } from './mappers.js';
import {
  CreateMyProgramDto,
  CreateMyWorkoutDto,
  MyProgramInputDto,
  MyWorkoutDto,
  MyWorkoutPlanDto,
  UpdateMyWorkoutDto,
} from './my-workouts.dto.js';
import { UserProgramDto } from './training.dto.js';

// ExerciseInfo has the ExerciseDto shape, so the view maps as it is.
const toMyWorkoutDto = (w: MyWorkoutView): MyWorkoutDto => ({ ...w });

/** «Мои тренировки» and «моя программа» (task 037, SPEC programs 5). Another athlete's — 404. */
@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class MyWorkoutsController {
  constructor(
    private readonly workouts: MyWorkouts,
    private readonly programs: MyPrograms,
  ) {}

  @Get('my-workouts')
  @ApiOkResponse({ type: [MyWorkoutDto] })
  async listMyWorkouts(
    @CurrentUser() user: AuthUser,
    @RequestLocale() locale: Locale,
  ): Promise<MyWorkoutDto[]> {
    return (await this.workouts.list(user.id, locale)).map(toMyWorkoutDto);
  }

  @Post('my-workouts')
  @ApiCreatedResponse({ type: MyWorkoutDto, description: '400 invalid_session with field errors' })
  async createMyWorkout(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateMyWorkoutDto,
    @RequestLocale() locale: Locale,
  ): Promise<MyWorkoutDto> {
    return toMyWorkoutDto(
      await this.workouts.create(
        user.id,
        {
          name: dto.name,
          fromWorkoutId: dto.fromWorkoutId,
          exercises: dto.exercises?.map((e) => ({ ...e, id: e.id ?? null })),
        },
        locale,
      ),
    );
  }

  @Put('my-workouts/:id')
  @ApiOkResponse({ type: MyWorkoutDto, description: '400 invalid_session with field errors' })
  async updateMyWorkout(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMyWorkoutDto,
    @RequestLocale() locale: Locale,
  ): Promise<MyWorkoutDto> {
    return toMyWorkoutDto(
      await this.workouts.update(
        user.id,
        id,
        { name: dto.name, exercises: dto.exercises.map((e) => ({ ...e, id: e.id ?? null })) },
        locale,
      ),
    );
  }

  @Delete('my-workouts/:id')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '409 session_in_program while an own programme has it' })
  deleteMyWorkout(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.workouts.remove(user.id, id);
  }

  @Post('my-workouts/:id/start')
  @HttpCode(200)
  @ApiOkResponse({ type: MyWorkoutPlanDto })
  async startMyWorkout(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @RequestLocale() locale: Locale,
  ): Promise<MyWorkoutPlanDto> {
    const { sessionId, name, plan } = await this.workouts.start(user.id, id, locale);
    // PlannedSlot has the PlannedExerciseDto shape and field order.
    return { sessionId, name, bodyweightKg: plan.bodyweight, exercises: [...plan.exercises] };
  }

  @Post('my-programs')
  @ApiCreatedResponse({ type: UserProgramDto, description: 'Made and started at once' })
  async createMyProgram(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateMyProgramDto,
    @RequestLocale() locale: Locale,
  ): Promise<UserProgramDto> {
    return toUserProgramDto(await this.programs.create(user.id, dto, locale));
  }

  @Put('my-programs/:id')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'A running one takes it from its next session on' })
  updateMyProgram(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MyProgramInputDto,
  ): Promise<void> {
    return this.programs.update(user.id, id, dto);
  }
}
