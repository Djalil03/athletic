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
  Query,
  Res,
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
  AddEntry,
  CopyDay,
  DeleteEntry,
  GetDay,
  GetHistory,
  GetMeals,
  SaveMeals,
  UpdateEntry,
} from '../../application/diary.use-cases.js';
import { amountOf } from '../../domain/diary.js';
import {
  CopyDayInputDto,
  CopyDayResultDto,
  DateParamDto,
  DayDto,
  EntryDto,
  EntryInputDto,
  EntryPatchDto,
  HistoryDayDto,
  HistoryQueryDto,
  MealDto,
  MealsInputDto,
} from './diary.dto.js';

// The application views have exactly the response DTO shapes, so no mapping step is needed.
/** The food diary (task 042, SPEC nutrition 5): meals, entries, the day against the targets. */
@ApiTags('nutrition')
@ApiBearerAuth()
@Controller('me/nutrition')
export class DiaryController {
  constructor(
    private readonly day: GetDay,
    private readonly add: AddEntry,
    private readonly update: UpdateEntry,
    private readonly remove: DeleteEntry,
    private readonly copy: CopyDay,
    private readonly meals: GetMeals,
    private readonly saveMeals: SaveMeals,
    private readonly history: GetHistory,
  ) {}

  @Get('days/:date')
  @ApiOkResponse({ type: DayDto, description: '400 date_out_of_range — after tomorrow' })
  getNutritionDay(
    @CurrentUser() user: AuthUser,
    @Param() { date }: DateParamDto,
    @RequestLocale() locale: Locale,
  ): Promise<DayDto> {
    return this.day.execute(user.id, date, locale);
  }

  @Post('days/:date/copy')
  @HttpCode(200)
  @ApiOkResponse({
    type: CopyDayResultDto,
    description: 'Each entry is copied to a date once: a repeat adds nothing',
  })
  copyNutritionDay(
    @CurrentUser() user: AuthUser,
    @Param() { date }: DateParamDto,
    @Body() dto: CopyDayInputDto,
    @RequestLocale() locale: Locale,
  ): Promise<CopyDayResultDto> {
    return this.copy.execute(user.id, date, dto, locale);
  }

  @Post('entries')
  @ApiCreatedResponse({ type: EntryDto, description: 'Written' })
  @ApiOkResponse({
    type: EntryDto,
    description:
      'Already written under this clientId: the same answer. 400 invalid_amount, ' +
      'amount_too_large (over 3000 g without confirm), date_out_of_range; 404 food_not_found, ' +
      'meal_not_found; 409 client_id_reused',
  })
  async addFoodEntry(
    @CurrentUser() user: AuthUser,
    @Body() dto: EntryInputDto,
    @RequestLocale() locale: Locale,
    @Res({ passthrough: true }) res: { status(code: number): unknown },
  ): Promise<EntryDto> {
    const { view, created } = await this.add.execute(
      user.id,
      {
        clientId: dto.clientId,
        date: dto.date,
        mealId: dto.mealId,
        foodId: dto.foodId,
        amount: amountOf(dto),
        confirm: dto.confirm ?? false,
      },
      locale,
    );
    if (!created) res.status(200);
    return view;
  }

  @Patch('entries/:id')
  @ApiOkResponse({ type: EntryDto, description: '404 entry_not_found, meal_not_found' })
  updateFoodEntry(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EntryPatchDto,
    @RequestLocale() locale: Locale,
  ): Promise<EntryDto> {
    const amount =
      dto.grams !== undefined || dto.measureKey !== undefined || dto.amount !== undefined
        ? amountOf(dto)
        : undefined;
    return this.update.execute(
      user.id,
      id,
      { amount, mealId: dto.mealId, confirm: dto.confirm ?? false },
      locale,
    );
  }

  @Delete('entries/:id')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '404 entry_not_found' })
  deleteFoodEntry(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.remove.execute(user.id, id);
  }

  @Get('meals')
  @ApiOkResponse({ type: [MealDto], description: 'Breakfast, lunch, dinner, a snack at first' })
  getMeals(@CurrentUser() user: AuthUser): Promise<MealDto[]> {
    return this.meals.execute(user.id);
  }

  @Put('meals')
  @ApiOkResponse({
    type: [MealDto],
    description: '400 too_many_meals (over 8 shown); 400 invalid_meals with field errors',
  })
  saveMealList(@CurrentUser() user: AuthUser, @Body() dto: MealsInputDto): Promise<MealDto[]> {
    return this.saveMeals.execute(user.id, dto.meals);
  }

  @Get('history')
  @ApiOkResponse({ type: [HistoryDayDto], description: 'Days with entries; at most a year' })
  getNutritionHistory(
    @CurrentUser() user: AuthUser,
    @Query() query: HistoryQueryDto,
  ): Promise<HistoryDayDto[]> {
    return this.history.execute(user.id, query.from, query.to);
  }
}
