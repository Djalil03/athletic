import { ACTIVITY_LEVELS, NUTRITION_GOALS, SEXES } from '@athletic/core';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Matches, ValidateNested } from 'class-validator';

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class TargetsInputDto {
  @ApiProperty({ example: 2650 }) @IsNumber() kcal: number;
  @ApiProperty({ example: 160, description: 'g' }) @IsNumber() protein: number;
  @ApiProperty({ example: 72, description: 'g' }) @IsNumber() fat: number;
  @ApiProperty({ example: 300, description: 'g' }) @IsNumber() carbs: number;
}

/** The questionnaire (checked by core: 400 invalid_profile with field errors). */
export class NutritionProfileInputDto {
  @ApiProperty({ enum: SEXES }) @IsString() sex: string;
  @ApiProperty({ example: '1996-05-01' }) @Matches(LOCAL_DATE) birthDate: string;
  @ApiProperty({ example: 180 }) @IsNumber() heightCm: number;
  @ApiProperty({ enum: ACTIVITY_LEVELS }) @IsString() activity: string;
  @ApiProperty({ enum: NUTRITION_GOALS, description: 'cut −15 %, maintain, bulk +10 %' })
  @IsString()
  goal: string;

  @ApiPropertyOptional({
    type: TargetsInputDto,
    nullable: true,
    description: '«Своя норма»; null — worked out from the profile and the body weight',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => TargetsInputDto)
  customTargets?: TargetsInputDto | null;
}

export class TargetsDto {
  @ApiProperty() kcal: number;
  @ApiProperty({ description: 'g' }) protein: number;
  @ApiProperty({ description: 'g' }) fat: number;
  @ApiProperty({ description: 'g' }) carbs: number;
}

export class NutritionProfileDto {
  @ApiProperty({ enum: SEXES }) sex: string;
  @ApiProperty() birthDate: string;
  @ApiProperty() heightCm: number;
  @ApiProperty({ enum: ACTIVITY_LEVELS }) activity: string;
  @ApiProperty({ enum: NUTRITION_GOALS }) goal: string;
  @ApiPropertyOptional({ type: TargetsDto, nullable: true }) customTargets: TargetsDto | null;
}

export class BodyWeightDto {
  @ApiProperty() weightKg: number;
  @ApiProperty() measuredOn: string;
}

export class DailyTargetsDto extends TargetsDto {
  @ApiProperty() date: string;
  @ApiProperty({ enum: ['custom', 'calculated'] }) source: 'custom' | 'calculated';
  @ApiPropertyOptional({
    type: BodyWeightDto,
    nullable: true,
    description: 'The last body weight on or before the date',
  })
  basedOnWeight: BodyWeightDto | null;
  @ApiProperty({ description: 'Own targets, and the weight has changed since they were set' })
  weightChangedSinceCustom: boolean;
}

export class TargetsQueryDto {
  @ApiPropertyOptional({ example: '2026-10-22', description: 'Local date; today by default' })
  @IsOptional()
  @Matches(LOCAL_DATE)
  date?: string;
}
