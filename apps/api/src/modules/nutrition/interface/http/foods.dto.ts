import {
  FOOD_SOURCES,
  FOOD_TYPES,
  MEASURE_KEYS,
  type FoodSource,
  type FoodType,
} from '@athletic/core';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class MeasureDto {
  @ApiProperty({ enum: MEASURE_KEYS }) @IsString() key: string;
  @ApiProperty({ example: 300, description: 'g in one' }) @IsNumber() grams: number;
}

/** GET /foods (task 040): search, a page at a time. */
export class FoodQueryDto {
  @ApiPropertyOptional({ description: 'Name or alias; typos forgiven (pg_trgm)' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  query?: string;

  @ApiPropertyOptional({ enum: FOOD_TYPES })
  @IsOptional()
  @IsIn(FOOD_TYPES)
  type?: FoodType;

  @ApiPropertyOptional({
    enum: ['all', 'recent', 'mine'],
    description: 'recent: in my diary of the last 30 days; mine: my own foods',
  })
  @IsOptional()
  @IsIn(['all', 'recent', 'mine'])
  scope?: 'all' | 'recent' | 'mine';

  @ApiPropertyOptional({ description: 'nextCursor of the previous page' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  @ApiPropertyOptional({ enum: ['ru', 'kk', 'en'] })
  @IsOptional()
  @IsIn(['ru', 'kk', 'en'])
  locale?: string;
}

export class AttributionDto {
  @ApiProperty({ example: 'Open Food Facts' }) name: string;
  @ApiProperty({ example: 'ODbL' }) license: string;
  @ApiProperty({ example: 'https://world.openfoodfacts.org' }) url: string;
}

export class FoodDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: FOOD_TYPES }) type: FoodType;
  @ApiProperty({ enum: FOOD_SOURCES, description: 'athletic = our base, off = Open Food Facts' })
  source: FoodSource;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) brand: string | null;
  @ApiProperty({ type: String, nullable: true }) barcode: string | null;
  @ApiProperty({ description: 'Per 100 g' }) kcal: number;
  @ApiProperty({ description: 'g per 100 g' }) protein: number;
  @ApiProperty({ description: 'g per 100 g' }) fat: number;
  @ApiProperty({ description: 'g per 100 g' }) carbs: number;
  @ApiProperty({ type: [MeasureDto], description: '«1 порция = 300 г»' }) measures: MeasureDto[];
  @ApiProperty({ enum: ['machine', 'reviewed'], description: 'Of the shown name' })
  translationStatus: 'machine' | 'reviewed';
  @ApiProperty({ description: 'My own food' }) own: boolean;
  @ApiProperty({ description: 'In my diary of the last 30 days (the search; false on the card)' })
  recent: boolean;
  @ApiProperty({
    type: AttributionDto,
    nullable: true,
    description: 'For Open Food Facts: show «Данные: Open Food Facts (ODbL)» with the food',
  })
  attribution: AttributionDto | null;
}

export class FoodPageDto {
  @ApiProperty({ type: [FoodDto] }) items: FoodDto[];
  @ApiProperty({ type: String, nullable: true }) nextCursor: string | null;
}

/** «Мой продукт» (checked by core: 400 invalid_food with field errors). */
export class OwnFoodInputDto {
  @ApiProperty({ example: 'Творог 5 %' }) @IsString() name: string;
  @ApiProperty({ example: 121, description: 'Per 100 g, as on the label' })
  @IsNumber()
  kcal: number;
  @ApiProperty({ example: 17.2 }) @IsNumber() protein: number;
  @ApiProperty({ example: 5 }) @IsNumber() fat: number;
  @ApiProperty({ example: 1.8 }) @IsNumber() carbs: number;

  @ApiPropertyOptional({ type: [MeasureDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MeasureDto)
  measures?: MeasureDto[];
}

/** What is left out stays as it was. */
export class OwnFoodPatchDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() kcal?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() protein?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() fat?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() carbs?: number;

  @ApiPropertyOptional({ type: [MeasureDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MeasureDto)
  measures?: MeasureDto[];
}
