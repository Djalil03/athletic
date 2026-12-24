import { LOCALES, type Locale } from '@athletic/core';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../../../shared/http/auth.js';
import { RequestLocale } from '../../../../shared/http/locale.js';
import {
  toAdminExercise,
  type AdminExerciseView,
  type AdminProgramView,
} from '../../application/admin/admin-views.js';
import {
  CreateExercise,
  DeleteExercise,
  ListAdminExercises,
  ListUserExercises,
  PublishExercise,
  ReplaceExercise,
  UpdateExerciseTranslation,
} from '../../application/admin/exercise-admin.use-cases.js';
import {
  CreateProgram,
  DeleteProgram,
  GetAdminProgram,
  ListAdminPrograms,
  ReplaceProgram,
  SetProgramPublished,
} from '../../application/admin/program-admin.use-cases.js';
import type { ProgramDraftInput } from '../../domain/program-draft.js';
import {
  AdminExerciseDto,
  AdminExercisesQueryDto,
  AdminProgramDto,
  CreateExerciseDto,
  ExerciseInUseDto,
  ExerciseInputDto,
  InvalidDraftDto,
  ProgramInUseDto,
  ProgramInputDto,
  PublishProgramDto,
  TranslationPatchDto,
} from './admin-catalog.dto.js';

/** The updatedAt a form was opened with (task 063); none: no check. */
const expectedOf = (dto: { expectedUpdatedAt?: string }): Date | undefined =>
  dto.expectedUpdatedAt ? new Date(dto.expectedUpdatedAt) : undefined;

const toExerciseDraft = (dto: ExerciseInputDto) => ({
  equipment: dto.equipment,
  primaryMuscles: dto.primaryMuscles,
  secondaryMuscles: dto.secondaryMuscles,
  movements: dto.movements,
  bodyweightLoaded: dto.bodyweightLoaded,
  repTolerance: dto.repTolerance,
  // Left out = as before; the use case fills them in.
  category: dto.category,
  level: dto.level,
  mechanic: dto.mechanic,
  force: dto.force,
  images: dto.images,
  hidden: dto.hidden,
  translations: dto.translations.map((t) => ({
    locale: t.locale,
    name: t.name,
    technique: t.technique ?? null,
    aliases: t.aliases,
    status: t.status,
  })),
});

const toProgramDraft = (dto: ProgramInputDto): ProgramDraftInput => ({
  slug: dto.slug,
  tier: dto.tier,
  sport: dto.sport,
  variants: dto.variants,
  weeksPerBlock: dto.weeksPerBlock,
  blocks: dto.blocks,
  progression: dto.progression,
  translations: dto.translations.map((t) => ({
    locale: t.locale,
    name: t.name,
    description: t.description ?? null,
    fitsIf: t.fitsIf ?? null,
  })),
  // Left out: stays as it is (completeDraft).
  goal: dto.goal,
  level: dto.level,
  daysPerWeek: dto.daysPerWeek,
  sessionMinutes: dto.sessionMinutes,
  equipment: dto.equipment,
  sessions: dto.sessions.map((s) => ({
    id: s.id ?? null,
    key: s.key,
    translations: s.translations.map((t) => ({ locale: t.locale, name: t.name })),
    exercises: s.exercises.map((e) => ({
      id: e.id ?? null,
      exerciseId: e.exerciseId,
      role: e.role,
      alternativeIds: e.alternativeIds,
      groupId: e.groupId ?? null,
      rules: e.rules,
      modifiers: e.modifiers
        ? {
            ...(e.modifiers.pause && { pause: { ...e.modifiers.pause } }),
            ...(e.modifiers.tempo !== undefined && { tempo: e.modifiers.tempo }),
          }
        : null,
    })),
  })),
});

const toExerciseDto = (e: AdminExerciseView): AdminExerciseDto => ({
  id: e.id,
  updatedAt: (e.updatedAt ?? new Date(0)).toISOString(),
  slug: e.slug,
  equipment: e.equipment,
  primaryMuscles: e.primaryMuscles,
  secondaryMuscles: e.secondaryMuscles,
  movements: e.movements,
  bodyweightLoaded: e.bodyweightLoaded,
  repTolerance: e.repTolerance,
  category: e.category,
  level: e.level,
  mechanic: e.mechanic,
  force: e.force,
  images: e.images,
  source: e.source,
  sourceRef: e.sourceRef,
  hidden: e.hidden,
  reviewPriority: e.reviewPriority,
  translations: e.translations.map((t) => ({
    locale: t.locale,
    name: t.name,
    technique: t.technique,
    aliases: t.aliases,
    status: t.status,
  })),
  missingLocales: e.missingLocales,
});

const toProgramDto = (p: AdminProgramView): AdminProgramDto => ({
  id: p.id,
  updatedAt: (p.updatedAt ?? new Date(0)).toISOString(),
  slug: p.slug,
  // Admin lists and edits author and base programmes only.
  tier: p.tier as AdminProgramDto['tier'],
  sport: p.sport,
  variants: p.variants,
  weeksPerBlock: p.weeksPerBlock,
  // Author and base programmes always have blocks; only one's own are endless.
  blocks: p.blocks ?? 1,
  progression: p.progression,
  translations: p.translations.map((t) => ({
    locale: t.locale,
    name: t.name,
    description: t.description,
    fitsIf: t.fitsIf,
  })),
  sessions: p.sessions.map((s) => ({
    id: s.id,
    key: s.key,
    position: s.position,
    translations: s.translations.map((t) => ({ locale: t.locale, name: t.name })),
    exercises: s.exercises.map((e) => ({
      id: e.id,
      position: e.position,
      exerciseId: e.exerciseId,
      role: e.role,
      alternativeIds: e.alternativeIds,
      groupId: e.groupId,
      rules: e.rules,
      modifiers: e.modifiers,
    })),
  })),
  goal: p.goal,
  level: p.level,
  daysPerWeek: p.daysPerWeek,
  sessionMinutes: p.sessionMinutes,
  equipment: p.equipment,
  published: p.published,
  activeUsers: p.activeUsers,
  missingLocales: p.missingLocales,
});

/** Editing the shared exercise library (all languages at once). */
@ApiTags('admin')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/exercises')
export class AdminExercisesController {
  constructor(
    private readonly list: ListAdminExercises,
    private readonly create: CreateExercise,
    private readonly replace: ReplaceExercise,
    private readonly remove: DeleteExercise,
    private readonly userMade: ListUserExercises,
    private readonly publish: PublishExercise,
    private readonly translate: UpdateExerciseTranslation,
  ) {}

  @Get()
  @ApiOkResponse({ type: [AdminExerciseDto], description: '?source=user: the athletes’ own ones' })
  async listAdminExercises(@Query() query: AdminExercisesQueryDto): Promise<AdminExerciseDto[]> {
    if (query.source === 'user')
      return (await this.userMade.execute()).map((u) => ({
        ...toExerciseDto(toAdminExercise(u.exercise)),
        owner: u.owner,
        workouts: u.workouts,
      }));
    return (
      await this.list.execute({
        translationStatus: query.translationStatus,
        locale: query.locale,
        priority: query.priority,
      })
    ).map(toExerciseDto);
  }

  /** «Перенести в каталог» (task 028): shared from now on, the author keeps the history. */
  @Post(':id/publish')
  @HttpCode(200)
  @ApiOkResponse({ type: AdminExerciseDto })
  async publishExercise(@Param('id', ParseUUIDPipe) id: string): Promise<AdminExerciseDto> {
    return toExerciseDto(await this.publish.execute(id));
  }

  /** The quick edit of the read-through (task 029): one language of one exercise. */
  @Patch(':id/translations/:locale')
  @ApiOkResponse({ type: AdminExerciseDto })
  @ApiBadRequestResponse({ type: InvalidDraftDto })
  async updateExerciseTranslation(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('locale', new ParseEnumPipe(LOCALES)) locale: Locale,
    @Body() dto: TranslationPatchDto,
  ): Promise<AdminExerciseDto> {
    return toExerciseDto(await this.translate.execute(id, locale, dto));
  }

  @Post()
  @ApiOkResponse({ type: AdminExerciseDto })
  @ApiBadRequestResponse({ type: InvalidDraftDto })
  async createExercise(@Body() dto: CreateExerciseDto): Promise<AdminExerciseDto> {
    return toExerciseDto(await this.create.execute({ slug: dto.slug, ...toExerciseDraft(dto) }));
  }

  @Put(':id')
  @ApiOkResponse({ type: AdminExerciseDto })
  @ApiBadRequestResponse({ type: InvalidDraftDto })
  async replaceExercise(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ExerciseInputDto,
  ): Promise<AdminExerciseDto> {
    return toExerciseDto(await this.replace.execute(id, toExerciseDraft(dto), expectedOf(dto)));
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiConflictResponse({ type: ExerciseInUseDto })
  deleteExercise(
    @Param('id', ParseUUIDPipe) id: string,
    @RequestLocale() locale: Locale,
  ): Promise<void> {
    return this.remove.execute(id, locale);
  }
}

/** Editing author and base programme templates. */
@ApiTags('admin')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/programs')
export class AdminProgramsController {
  constructor(
    private readonly list: ListAdminPrograms,
    private readonly get: GetAdminProgram,
    private readonly create: CreateProgram,
    private readonly replace: ReplaceProgram,
    private readonly remove: DeleteProgram,
    private readonly publication: SetProgramPublished,
  ) {}

  @Get()
  @ApiOkResponse({ type: [AdminProgramDto] })
  async listAdminPrograms(): Promise<AdminProgramDto[]> {
    return (await this.list.execute()).map(toProgramDto);
  }

  @Get(':id')
  @ApiOkResponse({ type: AdminProgramDto })
  async getAdminProgram(@Param('id', ParseUUIDPipe) id: string): Promise<AdminProgramDto> {
    return toProgramDto(await this.get.execute(id));
  }

  @Post()
  @ApiOkResponse({ type: AdminProgramDto })
  @ApiBadRequestResponse({ type: InvalidDraftDto })
  async createProgram(@Body() dto: ProgramInputDto): Promise<AdminProgramDto> {
    return toProgramDto(await this.create.execute(toProgramDraft(dto)));
  }

  @Put(':id')
  @ApiOkResponse({ type: AdminProgramDto })
  @ApiBadRequestResponse({ type: InvalidDraftDto })
  async replaceProgram(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProgramInputDto,
  ): Promise<AdminProgramDto> {
    return toProgramDto(await this.replace.execute(id, toProgramDraft(dto), expectedOf(dto)));
  }

  @Put(':id/published')
  @ApiOkResponse({ type: AdminProgramDto })
  @ApiBadRequestResponse({
    type: InvalidDraftDto,
    description: 'Publishing without goal, level, days',
  })
  async setProgramPublished(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PublishProgramDto,
  ): Promise<AdminProgramDto> {
    return toProgramDto(await this.publication.execute(id, dto.published));
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiConflictResponse({ type: ProgramInUseDto })
  deleteProgram(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.remove.execute(id);
  }
}
