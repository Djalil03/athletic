import { FOOD_SOURCES, FOOD_TYPES, LOCALES, type FoodSource, type FoodType } from '@athletic/core';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { MeasureDto } from './foods.dto.js';

export class FoodTranslationDto {
  @ApiProperty({ enum: LOCALES }) @IsString() locale: string;
  @ApiProperty({ description: 'Empty: no translation, the Russian name is shown' })
  @IsString()
  @MaxLength(200)
  name: string;
  @ApiProperty({ type: [String], description: 'What else it is called: «палов», «ош»' })
  @IsArray()
  @ArrayMaxSize(40)
  @IsString({ each: true })
  aliases: string[];
  @ApiProperty({ enum: ['machine', 'reviewed'] }) @IsString() status: string;
}

export class AdminFoodDto {
  @ApiProperty() id: string;
  @ApiProperty({ description: 'ISO time of the last change; send it back as expectedUpdatedAt' })
  updatedAt: string;
  @ApiProperty({ type: String, nullable: true }) slug: string | null;
  @ApiProperty({ enum: FOOD_TYPES }) type: FoodType;
  @ApiProperty({ enum: FOOD_SOURCES }) source: FoodSource;
  @ApiProperty({ type: String, nullable: true, description: 'source = user: the author' })
  ownerId: string | null;
  @ApiProperty({ type: String, nullable: true }) barcode: string | null;
  @ApiProperty({ type: String, nullable: true }) brand: string | null;
  @ApiProperty() kcal: number;
  @ApiProperty() protein: number;
  @ApiProperty() fat: number;
  @ApiProperty() carbs: number;
  @ApiProperty({ type: [MeasureDto] }) measures: MeasureDto[];
  @ApiProperty() hidden: boolean;
  @ApiProperty({ type: [FoodTranslationDto] }) translations: FoodTranslationDto[];
  @ApiProperty({ description: '4·P + 4·C + 9·F more than 15 % off the kcal' }) mismatch: boolean;
}

export class AdminFoodPageDto {
  @ApiProperty({ type: [AdminFoodDto] }) items: AdminFoodDto[];
  @ApiProperty({ type: String, nullable: true }) nextCursor: string | null;
  @ApiProperty({ description: 'All that match the filters' }) total: number;
}

const toBool = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

/** GET /admin/foods (task 045). */
export class AdminFoodQueryDto {
  @ApiPropertyOptional({ description: 'A name or alias in any language, a barcode, a slug' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  query?: string;

  @ApiPropertyOptional({ enum: FOOD_TYPES })
  @IsOptional()
  @IsIn(FOOD_TYPES)
  type?: FoodType;

  @ApiPropertyOptional({ enum: FOOD_SOURCES })
  @IsOptional()
  @IsIn(FOOD_SOURCES)
  source?: FoodSource;

  @ApiPropertyOptional({
    enum: ['machine', 'reviewed'],
    description: 'machine: a name (of `locale`, if given) waits for the read-through',
  })
  @IsOptional()
  @IsIn(['machine', 'reviewed'])
  status?: 'machine' | 'reviewed';

  @ApiPropertyOptional({ enum: LOCALES })
  @IsOptional()
  @IsIn(LOCALES)
  locale?: 'ru' | 'kk' | 'en';

  @ApiPropertyOptional({ description: 'Only those whose kcal do not match the macros (±15 %)' })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  mismatch?: boolean;

  @ApiPropertyOptional({ description: 'nextCursor of the previous page' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 200, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}

/** A food of the admin area: checked by core (400 invalid_food with field errors). */
export class AdminFoodInputDto {
  @ApiPropertyOptional({
    description:
      'The updatedAt the form was opened with: a newer record answers 409 changed_meanwhile',
  })
  @IsOptional()
  @IsISO8601()
  expectedUpdatedAt?: string;

  @ApiProperty({ enum: FOOD_TYPES }) @IsIn(FOOD_TYPES) type: FoodType;
  @ApiProperty({ description: 'Per 100 g' }) @IsNumber() kcal: number;
  @ApiProperty() @IsNumber() protein: number;
  @ApiProperty() @IsNumber() fat: number;
  @ApiProperty() @IsNumber() carbs: number;

  @ApiProperty({ type: [MeasureDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MeasureDto)
  measures: MeasureDto[];

  @ApiProperty({ type: [FoodTranslationDto], description: 'ru is required' })
  @IsArray()
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => FoodTranslationDto)
  translations: FoodTranslationDto[];

  @ApiProperty({ description: 'Out of the search; the diary keeps pointing at it' })
  @IsBoolean()
  hidden: boolean;
}

export class FoodTranslationPatchDto {
  @ApiProperty() @IsString() @MaxLength(200) name: string;
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(40)
  @IsString({ each: true })
  aliases: string[];
  @ApiProperty({ enum: ['machine', 'reviewed'] }) @IsString() status: string;
}
