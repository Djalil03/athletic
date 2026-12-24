import { LOCALES, MEAL_UNITS, type Locale, type MealUnit } from '@athletic/core';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { NutrientsDto } from './diary.dto.js';

export class MealParseInputDto {
  @ApiProperty({ maxLength: 300, example: 'картошка вареная с курицей' })
  @IsString()
  // The domain says invalid_text over 300; this only stops a huge body.
  @MaxLength(2000)
  text: string;

  @ApiPropertyOptional({
    enum: LOCALES,
    description: 'The language of the phrase; else the request’s',
  })
  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;

  @ApiPropertyOptional({
    example: '2026-10-29',
    description: 'The local today — the day of the limit; outside UTC today ± 1 day — UTC today',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string;
}

export class ParsedAlternativeDto {
  @ApiProperty() foodId: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: ['dry', 'cooked'] }) form: 'dry' | 'cooked';
  @ApiProperty({ description: 'Its grams for the same phrase' }) grams: number;
  @ApiProperty({ type: () => NutrientsDto, description: 'Per 100 g: the line is counted by it' })
  per100: NutrientsDto;
}

export class ParsedFoodDto {
  @ApiProperty({ description: 'The words of the phrase it comes from' }) text: string;
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Found in the base' })
  foodId: string | null;
  @ApiProperty() name: string;
  @ApiProperty() grams: number;
  @ApiPropertyOptional({ type: Number, nullable: true }) amount: number | null;
  @ApiPropertyOptional({ enum: MEAL_UNITS, nullable: true }) unit: MealUnit | null;
  @ApiProperty() kcal: number;
  @ApiProperty() protein: number;
  @ApiProperty() fat: number;
  @ApiProperty() carbs: number;
  @ApiProperty({
    enum: ['base', 'estimate', 'unknown'],
    description: 'base — from our base; estimate — the model’s «примерно»; unknown — «не нашли»',
  })
  source: 'base' | 'estimate' | 'unknown';
  @ApiProperty({ description: 'Over 3 kg: to be confirmed, as an entry is' }) needsConfirm: boolean;
  @ApiProperty({ description: 'No amount said: the usual portion («примерно»)' })
  amountEstimated: boolean;
  @ApiPropertyOptional({
    enum: ['dry', 'cooked'],
    nullable: true,
    description: 'Dry or cooked, where the base has the food both ways (task 065)',
  })
  form: 'dry' | 'cooked' | null;
  @ApiPropertyOptional({
    type: () => ParsedAlternativeDto,
    nullable: true,
    description: 'The other form of the same food: a tap switches the line to it',
  })
  alternative: ParsedAlternativeDto | null;
}

export class MealParseDto {
  @ApiProperty({ enum: ['ai', 'basic'], description: 'basic — the phrase split by its words' })
  mode: 'ai' | 'basic';
  @ApiProperty({ type: [ParsedFoodDto] }) items: ParsedFoodDto[];
}
