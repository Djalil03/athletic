import type { Locale } from '@athletic/core';
import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { RequestLocale } from '../../../../shared/http/locale.js';
import {
  CreateOwnExercise,
  DeleteOwnExercise,
  UpdateOwnExercise,
} from '../../application/own-exercise.use-cases.js';
import { ExerciseInUseDto, InvalidDraftDto } from './admin-catalog.dto.js';
import { ExerciseCardDto, OwnExerciseInputDto, OwnExercisePatchDto } from './catalog.dto.js';

/** «Своё упражнение» (task 028): seen only by its author, works wherever a shared one does. */
@ApiTags('me')
@ApiBearerAuth()
@Controller('me/exercises')
export class OwnExercisesController {
  constructor(
    private readonly create: CreateOwnExercise,
    private readonly update: UpdateOwnExercise,
    private readonly remove: DeleteOwnExercise,
  ) {}

  @Post()
  @ApiCreatedResponse({ type: ExerciseCardDto })
  @ApiBadRequestResponse({ type: InvalidDraftDto, description: 'invalid_exercise, per field' })
  createOwnExercise(
    @CurrentUser() user: AuthUser,
    @Body() dto: OwnExerciseInputDto,
    @RequestLocale() locale: Locale,
  ): Promise<ExerciseCardDto> {
    return this.create.execute(
      user.id,
      {
        name: dto.name,
        primaryMuscle: dto.primaryMuscle,
        secondaryMuscles: dto.secondaryMuscles ?? [],
        equipment: dto.equipment ?? [],
        bodyweightLoaded: dto.bodyweightLoaded ?? false,
      },
      locale,
    );
  }

  @Patch(':id')
  @ApiOkResponse({ type: ExerciseCardDto })
  @ApiBadRequestResponse({ type: InvalidDraftDto })
  updateOwnExercise(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: OwnExercisePatchDto,
    @RequestLocale() locale: Locale,
  ): Promise<ExerciseCardDto> {
    return this.update.execute(user.id, id, dto, locale);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiConflictResponse({ type: ExerciseInUseDto, description: 'Logged with it: hide it instead' })
  deleteOwnExercise(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @RequestLocale() locale: Locale,
  ): Promise<void> {
    return this.remove.execute(user.id, id, locale);
  }
}
