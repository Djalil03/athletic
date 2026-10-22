import { EQUIPMENT, LOCALES, type Equipment, type Locale } from '@athletic/core';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateMeDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) displayName?: string;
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
}
