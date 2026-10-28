import { MEASURE_KEYS, type MeasureKey } from '@athletic/core';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { FoodDto } from './foods.dto.js';

export class FrequentQueryDto {
  @ApiProperty() @IsUUID() mealId: string;
}

export class PinInputDto {
  @ApiProperty() @IsUUID() mealId: string;
  @ApiProperty() @IsUUID() foodId: string;
}

export class PinParamDto {
  @ApiProperty() @IsUUID() id: string;
}

export class FrequentFoodDto {
  @ApiProperty({ type: FoodDto }) food: FoodDto;
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Pinned: its pin' })
  pinId: string | null;
  @ApiProperty({ description: 'Last time’s amount, g' }) grams: number;
  @ApiPropertyOptional({ enum: MEASURE_KEYS, nullable: true, description: '«2 шт»: the measure' })
  measureKey: MeasureKey | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) measureAmount: number | null;
  @ApiProperty({ description: 'Of that amount' }) kcal: number;
}

export class FoodPinDto {
  @ApiProperty() id: string;
  @ApiProperty() mealId: string;
  @ApiProperty() foodId: string;
  @ApiProperty() position: number;
}
