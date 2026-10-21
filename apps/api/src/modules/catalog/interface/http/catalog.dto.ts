import {
  CYCLE_PHASES,
  PROGRESSION_METHOD_TYPES,
  type CyclePhase,
  type ProgressionMethodType,
} from '@athletic/core';
import { ApiExtraModels, ApiProperty, ApiPropertyOptional, getSchemaPath } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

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
  @ApiPropertyOptional({
    description: 'Part of the name (the user language, Russian as a fallback); up to 20 results',
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  query?: string;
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

/** One week of the cycle wave (see @athletic/core cycleOutline). */
export class CycleWeekDto {
  @ApiProperty({ enum: CYCLE_PHASES }) phase: CyclePhase;
  @ApiProperty({ description: 'Share of 1RM the week prescribes' }) percent: number;
}

/** A progression method (see @athletic/core ProgressionMethod). */
export class ProgressionMethodDto {
  @ApiProperty({ enum: PROGRESSION_METHOD_TYPES }) type: ProgressionMethodType;
  @ApiPropertyOptional({
    type: [Number],
    description: 'waveReview: kg, ascending, multiples of 1,25 (e.g. [2.5, 5])',
  })
  increments?: number[];
}

/** OpenAPI for a method per variant: { strength: ProgressionMethodDto, … }. */
export const PROGRESSION_SCHEMA = {
  type: 'object',
  additionalProperties: { $ref: getSchemaPath(ProgressionMethodDto) },
  description: 'How the 1RM changes, per variant',
} as const;

@ApiExtraModels(ProgressionMethodDto)
export class ProgramDetailDto extends ProgramSummaryDto {
  @ApiProperty(PROGRESSION_SCHEMA) progression: Record<string, ProgressionMethodDto>;
  @ApiProperty({ type: [ProgramSessionDto] }) sessions: ProgramSessionDto[];
  @ApiProperty({
    type: [CycleWeekDto],
    description: 'Wave of the first variant by its first main exercise, a week per entry',
  })
  cycle: CycleWeekDto[];
}
