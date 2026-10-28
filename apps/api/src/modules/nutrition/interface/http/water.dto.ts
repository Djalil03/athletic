import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export class WaterInputDto {
  @ApiProperty({ minimum: 0, maximum: 20, description: 'Glasses of 250 ml that day' })
  @IsInt()
  @Min(0)
  @Max(20)
  glasses: number;
}

export class WaterDto {
  @ApiProperty({ example: '2026-10-28' }) date: string;
  @ApiProperty() glasses: number;
  @ApiProperty({ example: 250 }) glassMl: number;
  @ApiProperty({ description: 'One’s own goal, else 33 ml × body weight to 250, else 2 500' })
  goalMl: number;
}
