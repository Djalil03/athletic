import type { Locale } from '@athletic/core';
import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../shared/http/auth.js';
import { RequestLocale } from '../shared/http/locale.js';
import {
  ExerciseDto,
  ExerciseQueryDto,
  ProgramDetailDto,
  ProgramSummaryDto,
} from './catalog.dto.js';
import { CatalogService } from './catalog.service.js';

@ApiTags('catalog')
@ApiBearerAuth()
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('exercises')
  @ApiOkResponse({ type: [ExerciseDto] })
  listExercises(
    @CurrentUser() user: AuthUser,
    @Query() query: ExerciseQueryDto,
    @RequestLocale() locale: Locale,
  ): Promise<ExerciseDto[]> {
    return this.catalog.listExercises(user.id, query, locale);
  }

  @Get('programs')
  @ApiOkResponse({ type: [ProgramSummaryDto] })
  listPrograms(
    @CurrentUser() user: AuthUser,
    @RequestLocale() locale: Locale,
  ): Promise<ProgramSummaryDto[]> {
    return this.catalog.listPrograms(user.id, locale);
  }

  @Get('programs/:idOrSlug')
  @ApiOkResponse({ type: ProgramDetailDto })
  getProgram(
    @CurrentUser() user: AuthUser,
    @Param('idOrSlug') idOrSlug: string,
    @RequestLocale() locale: Locale,
  ): Promise<ProgramDetailDto> {
    return this.catalog.getProgram(user.id, idOrSlug, locale);
  }

  @Post('programs/:idOrSlug/copy')
  @ApiOkResponse({ type: ProgramDetailDto })
  copyProgram(
    @CurrentUser() user: AuthUser,
    @Param('idOrSlug') idOrSlug: string,
    @RequestLocale() locale: Locale,
  ): Promise<ProgramDetailDto> {
    return this.catalog.copyProgram(user.id, idOrSlug, locale);
  }
}
