import { DEFAULT_MEALS, MEASURE_KEYS, type DefaultMeal, type MeasureKey } from '@athletic/core';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { FoodDto } from './foods.dto.js';

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class NutrientsDto {
  @ApiProperty() kcal: number;
  @ApiProperty({ description: 'g' }) protein: number;
  @ApiProperty({ description: 'g' }) fat: number;
  @ApiProperty({ description: 'g' }) carbs: number;
}

export class MealDto {
  @ApiProperty() id: string;
  @ApiProperty({
    enum: DEFAULT_MEALS,
    nullable: true,
    description: 'A default meal: shown translated while name is null',
  })
  key: DefaultMeal | null;
  @ApiProperty({ type: String, nullable: true, description: 'Own name (or a renamed default)' })
  name: string | null;
  @ApiProperty({ description: 'Removed from the list; kept for the entries of past days' })
  hidden: boolean;
  @ApiProperty() position: number;
}

export class EntryDto {
  @ApiProperty() id: string;
  @ApiProperty() mealId: string;
  @ApiProperty({ type: FoodDto }) food: FoodDto;
  @ApiProperty() grams: number;
  @ApiProperty({ enum: MEASURE_KEYS, nullable: true, description: 'As entered: «2 штуки»' })
  measureKey: MeasureKey | null;
  @ApiProperty({ type: Number, nullable: true }) measureAmount: number | null;
  @ApiProperty({ type: NutrientsDto, description: 'As it was when written' })
  nutrients: NutrientsDto;
}

export class DayMealDto extends MealDto {
  @ApiProperty({ type: [EntryDto] }) entries: EntryDto[];
  @ApiProperty({ type: NutrientsDto }) total: NutrientsDto;
}

export class DayDto {
  @ApiProperty({ example: '2026-10-22' }) date: string;
  @ApiProperty({ type: [DayMealDto], description: 'Shown meals; a hidden one with entries too' })
  meals: DayMealDto[];
  @ApiProperty({ type: NutrientsDto }) total: NutrientsDto;
  @ApiProperty({ type: NutrientsDto, nullable: true }) targets: NutrientsDto | null;
  @ApiProperty({
    type: NutrientsDto,
    nullable: true,
    description: 'Eaten − targets: positive = over, negative = still to eat',
  })
  against: NutrientsDto | null;
  @ApiProperty({ enum: ['profile_required', 'weight_required'], nullable: true })
  targetsMissing: 'profile_required' | 'weight_required' | null;
}

export class DateParamDto {
  @ApiProperty({ example: '2026-10-22' }) @Matches(LOCAL_DATE) date: string;
}

/** grams, or measureKey with amount (steps of 0,5). */
export class EntryInputDto {
  @ApiProperty({ description: 'Made once per entry by the client: a repeat writes nothing' })
  @IsUUID()
  clientId: string;
  @ApiProperty({ example: '2026-10-22', description: 'Local date, up to tomorrow' })
  @Matches(LOCAL_DATE)
  date: string;
  @ApiProperty() @IsUUID() mealId: string;
  @ApiProperty() @IsUUID() foodId: string;
  @ApiPropertyOptional({ example: 150 }) @IsOptional() @IsNumber() grams?: number;
  @ApiPropertyOptional({ enum: MEASURE_KEYS }) @IsOptional() @IsString() measureKey?: string;
  @ApiPropertyOptional({ example: 1, description: 'So many of the measure' })
  @IsOptional()
  @IsNumber()
  amount?: number;
  @ApiPropertyOptional({ description: 'Over 3000 g: «Точно {n} г?» answered yes' })
  @IsOptional()
  @IsBoolean()
  confirm?: boolean;
}

export class EntryPatchDto {
  @ApiPropertyOptional() @IsOptional() @IsNumber() grams?: number;
  @ApiPropertyOptional({ enum: MEASURE_KEYS }) @IsOptional() @IsString() measureKey?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() amount?: number;
  @ApiPropertyOptional() @IsOptional() @IsUUID() mealId?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() confirm?: boolean;
}

export class CopyDayInputDto {
  @ApiProperty({ example: '2026-10-21' }) @Matches(LOCAL_DATE) fromDate: string;
  @ApiPropertyOptional({ description: 'One meal; the whole day when left out' })
  @IsOptional()
  @IsUUID()
  mealId?: string;
}

export class CopyDayResultDto {
  @ApiProperty({ description: 'Entries added (0 when copied before)' }) copied: number;
  @ApiProperty({ type: DayDto }) day: DayDto;
}

export class MealInputDto {
  @ApiPropertyOptional({ description: 'An existing meal; a new one without' })
  @IsOptional()
  @IsUUID()
  id?: string;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'null: back to the default name',
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string | null;
}

export class MealsInputDto {
  @ApiProperty({ type: [MealInputDto], description: 'The shown meals in order, up to 8' })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => MealInputDto)
  meals: MealInputDto[];
}

export class HistoryQueryDto {
  @ApiProperty({ example: '2026-09-22' }) @Matches(LOCAL_DATE) from: string;
  @ApiProperty({ example: '2026-10-22' }) @Matches(LOCAL_DATE) to: string;
}

export class HistoryDayDto extends NutrientsDto {
  @ApiProperty({ example: '2026-10-22' }) date: string;
}
