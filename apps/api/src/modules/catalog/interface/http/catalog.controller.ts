import type { Locale } from '@athletic/core';
import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { RequestLocale } from '../../../../shared/http/locale.js';
import { CopyProgram } from '../../application/copy-program.use-case.js';
import { GetProgram } from '../../application/get-program.use-case.js';
import { ListExercises } from '../../application/list-exercises.use-case.js';
import { ListPrograms } from '../../application/list-programs.use-case.js';
import {
  ExerciseDto,
  ExerciseQueryDto,
  ProgramDetailDto,
  ProgramSummaryDto,
} from './catalog.dto.js';

// The application views have exactly the response DTO shapes, so no mapping step is needed.
@ApiTags('catalog')
@ApiBearerAuth()
@Controller()
export class CatalogController {
  constructor(
    private readonly exercises: ListExercises,
    private readonly programs: ListPrograms,
    private readonly program: GetProgram,
    private readonly copy: CopyProgram,
  ) {}

  @Get('exercises')
  @ApiOkResponse({ type: [ExerciseDto] })
  listExercises(
    @CurrentUser() user: AuthUser,
    @Query() query: ExerciseQueryDto,
    @RequestLocale() locale: Locale,
  ): Promise<ExerciseDto[]> {
    return this.exercises.execute(user.id, query, locale);
  }

  @Get('programs')
  @ApiOkResponse({ type: [ProgramSummaryDto] })
  listPrograms(
    @CurrentUser() user: AuthUser,
    @RequestLocale() locale: Locale,
  ): Promise<ProgramSummaryDto[]> {
    return this.programs.execute(user.id, locale);
  }

  @Get('programs/:idOrSlug')
  @ApiOkResponse({ type: ProgramDetailDto })
  getProgram(
    @CurrentUser() user: AuthUser,
    @Param('idOrSlug') idOrSlug: string,
    @RequestLocale() locale: Locale,
  ): Promise<ProgramDetailDto> {
    return this.program.execute(user.id, idOrSlug, locale);
  }

  @Post('programs/:idOrSlug/copy')
  @ApiOkResponse({ type: ProgramDetailDto })
  copyProgram(
    @CurrentUser() user: AuthUser,
    @Param('idOrSlug') idOrSlug: string,
    @RequestLocale() locale: Locale,
  ): Promise<ProgramDetailDto> {
    return this.copy.execute(user.id, idOrSlug, locale);
  }
}
