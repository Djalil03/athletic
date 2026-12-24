import { DUMBBELL_STEPS, EQUIPMENT, LOCALES, type Equipment, type Locale } from '@athletic/core';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '../../../../shared/http/validation.js';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateMeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  displayName?: string;
  @ApiPropertyOptional({ enum: LOCALES }) @IsOptional() @IsIn(LOCALES) locale?: Locale;

  @ApiPropertyOptional({
    enum: EQUIPMENT,
    isArray: true,
    nullable: true,
    description: '«Мой зал»; null clears it (the search then shows everything)',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(EQUIPMENT.length)
  @IsIn(EQUIPMENT, { each: true })
  gymEquipment?: Equipment[] | null;

  @ApiPropertyOptional({
    enum: DUMBBELL_STEPS,
    description: 'Dumbbell / kettlebell weight step, kg per hand: the gym’s set of weights',
  })
  @IsOptional()
  @IsIn(DUMBBELL_STEPS)
  dumbbellStep?: number;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 500,
    maximum: 6000,
    description: 'Own water goal a day, ml (task 052); null — by body weight again',
  })
  @IsOptional()
  @IsInt()
  @Min(500)
  @Max(6000)
  waterGoalMl?: number | null;
}

export class ChangePasswordDto {
  @ApiProperty() @IsString() @MaxLength(128) currentPassword: string;
  @ApiProperty({ minLength: 8 }) @IsString() @MinLength(8) @MaxLength(128) newPassword: string;
}

export class DeleteAccountDto {
  @ApiProperty() @IsString() @MaxLength(128) password: string;
}
