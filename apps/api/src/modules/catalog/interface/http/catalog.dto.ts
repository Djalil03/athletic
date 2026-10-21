import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';

export class ExerciseDto {
  @ApiProperty() id: string;
  @ApiProperty() slug: string;
  @ApiProperty() name: string;
  @ApiPropertyOptional({ type: String, nullable: true }) technique: string | null;
  @ApiProperty({ type: [String] }) equipment: string[];
  @ApiProperty({ type: [String] }) primaryMuscles: string[];
  @ApiProperty({ type: [String] }) secondaryMuscles: string[];
  @ApiProperty({
    type: [String],
    description: 'Movement tags (pronation, supination, side-pressure, …)',
  })
  movements: string[];
  @ApiProperty() bodyweightLoaded: boolean;
  @ApiProperty() repTolerance: number;
}

export class ExerciseQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() muscle?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() movement?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() equipment?: string;
  @ApiPropertyOptional({ enum: ['ru', 'kk', 'en'] })
  @IsOptional()
  @IsIn(['ru', 'kk', 'en'])
  locale?: string;
}

export class ProgramSummaryDto {
  @ApiProperty() id: string;
  @ApiProperty() slug: string;
  @ApiProperty({ enum: ['author', 'base', 'custom'] }) tier: 'author' | 'base' | 'custom';
  @ApiProperty() sport: string;
  @ApiProperty() name: string;
  @ApiPropertyOptional({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ type: [String] }) variants: string[];
  @ApiProperty() weeksPerBlock: number;
  @ApiProperty() blocks: number;
  @ApiProperty() sessionsPerWeek: number;
}

export class PauseDto {
  @ApiProperty() seconds: number;
  @ApiPropertyOptional() at?: string;
}

export class SetModifiersDto {
  @ApiPropertyOptional({ type: PauseDto }) pause?: PauseDto;
  @ApiPropertyOptional() tempo?: string;
}

export class SessionExerciseDto {
  @ApiProperty() id: string;
  @ApiProperty() position: number;
  @ApiProperty({ enum: ['main', 'accessory'] }) role: 'main' | 'accessory';
  @ApiProperty({ type: ExerciseDto }) exercise: ExerciseDto;
  @ApiProperty({
    type: [ExerciseDto],
    description: 'Allowed swaps for an "exercise of choice" slot',
  })
  alternatives: ExerciseDto[];
  @ApiPropertyOptional({ type: String, nullable: true }) groupId: string | null;
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Progression rule per variant (see @athletic/core ProgressionRule)',
  })
  rules: Record<string, unknown>;
  @ApiPropertyOptional({ type: SetModifiersDto, nullable: true }) modifiers: SetModifiersDto | null;
}

export class ProgramSessionDto {
  @ApiProperty() id: string;
  @ApiProperty() key: string;
  @ApiProperty() position: number;
  @ApiProperty() name: string;
  @ApiProperty({ type: [SessionExerciseDto] }) exercises: SessionExerciseDto[];
}

export class ProgramDetailDto extends ProgramSummaryDto {
  @ApiProperty({ type: [ProgramSessionDto] }) sessions: ProgramSessionDto[];
}
