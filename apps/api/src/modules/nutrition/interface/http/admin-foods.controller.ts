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
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../../../shared/http/auth.js';
import {
  CreateAdminFood,
  DeleteAdminFood,
  GetAdminFood,
  ListAdminFoods,
  PublishFood,
  ReplaceAdminFood,
  UpdateFoodTranslation,
} from '../../application/admin-food.use-cases.js';
import {
  AdminFoodDto,
  AdminFoodInputDto,
  AdminFoodPageDto,
  AdminFoodQueryDto,
  FoodTranslationPatchDto,
} from './admin-foods.dto.js';

// The application views have exactly the response DTO shapes, so no mapping step is needed.
/** «Продукты» of the admin area (task 045): our base, Open Food Facts and the athletes' own. */
@ApiTags('admin')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/foods')
export class AdminFoodsController {
  constructor(
    private readonly list: ListAdminFoods,
    private readonly one: GetAdminFood,
    private readonly create: CreateAdminFood,
    private readonly replace: ReplaceAdminFood,
    private readonly translate: UpdateFoodTranslation,
    private readonly remove: DeleteAdminFood,
    private readonly publish: PublishFood,
  ) {}

  @Get()
  @ApiOkResponse({ type: AdminFoodPageDto, description: 'By the Russian name, a page at a time' })
  listAdminFoods(@Query() query: AdminFoodQueryDto): Promise<AdminFoodPageDto> {
    return this.list.execute({
      query: query.query ?? null,
      type: query.type ?? null,
      source: query.source ?? null,
      status: query.status ?? null,
      locale: query.locale ?? null,
      mismatch: query.mismatch ?? false,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Get(':id')
  @ApiOkResponse({ type: AdminFoodDto, description: '404 food_not_found' })
  getAdminFood(@Param('id', ParseUUIDPipe) id: string): Promise<AdminFoodDto> {
    return this.one.execute(id);
  }

  @Post()
  @ApiCreatedResponse({ type: AdminFoodDto, description: '400 invalid_food with field errors' })
  createAdminFood(@Body() dto: AdminFoodInputDto): Promise<AdminFoodDto> {
    return this.create.execute(dto);
  }

  @Put(':id')
  @ApiOkResponse({ type: AdminFoodDto, description: '400 invalid_food; 404 food_not_found' })
  replaceAdminFood(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminFoodInputDto,
  ): Promise<AdminFoodDto> {
    const { expectedUpdatedAt, ...draft } = dto;
    return this.replace.execute(
      id,
      draft,
      expectedUpdatedAt ? new Date(expectedUpdatedAt) : undefined,
    );
  }

  /** The read-through (as exercises, 029): one language of one food. */
  @Patch(':id/translations/:locale')
  @ApiOkResponse({ type: AdminFoodDto, description: '400 invalid_food' })
  updateFoodTranslation(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('locale', new ParseEnumPipe(LOCALES)) locale: Locale,
    @Body() dto: FoodTranslationPatchDto,
  ): Promise<AdminFoodDto> {
    return this.translate.execute(id, locale, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse({
    description: '409 food_in_use with details.entries — the diary points at it: hide it',
  })
  deleteAdminFood(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.remove.execute(id);
  }

  /** «Перенести в базу» (as exercises, 028): an athlete's own food, for everyone from now on. */
  @Post(':id/publish')
  @HttpCode(200)
  @ApiOkResponse({ type: AdminFoodDto, description: '409 not_a_user_food' })
  publishFood(@Param('id', ParseUUIDPipe) id: string): Promise<AdminFoodDto> {
    return this.publish.execute(id);
  }
}
