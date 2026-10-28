import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';
import { MealDto } from './diary.dto.js';
import { FoodDto } from './foods.dto.js';

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class IdeaQueryDto {
  @ApiProperty({ example: '2026-10-28' }) @Matches(LOCAL_DATE) date: string;
  @ApiProperty({ example: '16:00', description: 'The device’s time: no idea before 15:00' })
  // The domain answers invalid_time for anything but HH:MM.
  @IsString()
  localTime: string;
}

export class IdeaDismissDto {
  @ApiProperty({ example: '2026-10-28' }) @Matches(LOCAL_DATE) date: string;
}

export class IdeaRemainingDto {
  @ApiProperty() kcal: number;
  @ApiProperty({ description: 'g' }) protein: number;
}

export class IdeaItemDto {
  @ApiProperty({ type: FoodDto }) food: FoodDto;
  @ApiProperty() grams: number;
  @ApiProperty() kcal: number;
  @ApiProperty({ description: 'g' }) protein: number;
}

export class IdeaDto {
  @ApiProperty({ type: IdeaRemainingDto, description: 'Left of the day’s targets' })
  remaining: IdeaRemainingDto;
  @ApiProperty({ type: [IdeaItemDto] }) items: IdeaItemDto[];
  @ApiProperty() kcal: number;
  @ApiProperty({ description: 'g' }) protein: number;
  @ApiProperty({ type: MealDto, description: 'Where «Добавить» puts it' }) meal: MealDto;
}
