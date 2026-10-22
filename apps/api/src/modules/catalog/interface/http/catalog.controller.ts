import type { Locale } from '@athletic/core';
import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { RequestLocale } from '../../../../shared/http/locale.js';
import { CopyProgram } from '../../application/copy-program.use-case.js';
import { GetProgram } from '../../application/get-program.use-case.js';
import { GetExercise, SearchExercises } from '../../application/search-exercises.use-case.js';
import { ListPrograms, RecommendPrograms } from '../../application/list-programs.use-case.js';
import {
  ExerciseCardDto,
  ExercisePageDto,
  ExerciseQueryDto,
  ProgramDetailDto,
  ProgramQueryDto,
  ProgramSummaryDto,
  RecommendationDto,
  RecommendInputDto,
} from './catalog.dto.js';

// The application views have exactly the response DTO shapes, so no mapping step is needed.
@ApiTags('catalog')
@ApiBearerAuth()
@Controller()
export class CatalogController {
  constructor(
    private readonly exercises: SearchExercises,
    private readonly exercise: GetExercise,
    private readonly programs: ListPrograms,
    private readonly program: GetProgram,
    private readonly copy: CopyProgram,
    private readonly recommend: RecommendPrograms,
  ) {}

  @Get('exercises')
  @ApiOkResponse({
    type: ExercisePageDto,
    description: 'Mine of the last 30 days first, then exact, closer, read-through, by name',
  })
  listExercises(
    @CurrentUser() user: AuthUser,
    @Query() query: ExerciseQueryDto,
    @RequestLocale() locale: Locale,
  ): Promise<ExercisePageDto> {
    return this.exercises.execute(user.id, query, locale);
  }

  @Get('exercises/:idOrSlug')
  @ApiOkResponse({ type: ExerciseCardDto })
  getExercise(
    @CurrentUser() user: AuthUser,
    @Param('idOrSlug') idOrSlug: string,
    @RequestLocale() locale: Locale,
  ): Promise<ExerciseCardDto> {
    return this.exercise.execute(user.id, idOrSlug, locale);
  }

  @Get('programs')
  @ApiOkResponse({
    type: [ProgramSummaryDto],
    description: 'Published ones; the admin gets drafts too (published: false)',
  })
  listPrograms(
    @CurrentUser() user: AuthUser,
    @Query() query: ProgramQueryDto,
    @RequestLocale() locale: Locale,
  ): Promise<ProgramSummaryDto[]> {
    return this.programs.execute(user.id, locale, query, user.role === 'admin');
  }

  @Post('programs/recommend')
  @HttpCode(200)
  @ApiOkResponse({ type: [RecommendationDto], description: 'Up to three, best first' })
  recommendPrograms(
    @CurrentUser() user: AuthUser,
    @Body() dto: RecommendInputDto,
    @RequestLocale() locale: Locale,
  ): Promise<RecommendationDto[]> {
    return this.recommend.execute(user.id, { ...dto }, locale);
  }

  @Get('programs/:idOrSlug')
  @ApiOkResponse({ type: ProgramDetailDto })
  getProgram(
    @CurrentUser() user: AuthUser,
    @Param('idOrSlug') idOrSlug: string,
    @RequestLocale() locale: Locale,
  ): Promise<ProgramDetailDto> {
    return this.program.execute(user.id, idOrSlug, locale, user.role === 'admin');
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
