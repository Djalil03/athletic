import { READINESS_VALUES, type Readiness } from '@athletic/core';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { CycleWeekDto, ExerciseDto, SetModifiersDto } from '../../../catalog/index.js';

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

/** YYYY-MM-DD only: a calendar date, not a moment (the athlete's local date, task 007). */
const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_DATE_HINT = "The athlete's local date, YYYY-MM-DD, within UTC today −2 / +1 days";

export class SetInputDto {
  @ApiProperty({ description: 'Weight on the bar / belt, kg (added weight for pull-ups and dips)' })
  @IsNumber()
  @Min(0)
  @Max(1000)
  load: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  @Max(100)
  reps: number;
}

export class OneRepMaxInputDto {
  @ApiProperty() @IsUUID() exerciseId: string;

  @ApiProperty({ type: SetInputDto, description: 'A recent hard set: weight × reps (1–20 reps)' })
  @ValidateNested()
  @Type(() => SetInputDto)
  set: SetInputDto;
}

export class StartProgramDto {
  @ApiProperty() @IsUUID() programId: string;
  @ApiProperty({ example: 'strength' }) @IsString() variant: string;

  @ApiProperty({ example: '2026-10-21', description: LOCAL_DATE_HINT })
  @Matches(LOCAL_DATE)
  @IsDateString()
  startedOn: string;

  @ApiPropertyOptional({ description: 'Needed for weighted pull-ups / dips' })
  @IsOptional()
  @IsNumber()
  @Min(20)
  @Max(300)
  bodyweightKg?: number;

  @ApiPropertyOptional({ type: [OneRepMaxInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OneRepMaxInputDto)
  oneRepMaxes?: OneRepMaxInputDto[];

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'string' },
    description: 'sessionExerciseId → chosen exerciseId for "of choice" slots',
  })
  @IsOptional()
  @IsObject()
  choices?: Record<string, string>;
}

export class BodyMetricInputDto {
  @ApiProperty() @IsNumber() @Min(20) @Max(300) weightKg: number;
  @ApiProperty({ example: '2026-10-21', description: LOCAL_DATE_HINT })
  @Matches(LOCAL_DATE)
  @IsDateString()
  measuredOn: string;
}

export class LoggedExerciseDto {
  @ApiProperty() @IsUUID() sessionExerciseId: string;
  @ApiProperty({ description: 'The exercise actually done (may be an alternative)' })
  @IsUUID()
  exerciseId: string;

  @ApiProperty({ type: [SetInputDto] })
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => SetInputDto)
  sets: SetInputDto[];
}

export class LogWorkoutDto {
  @ApiProperty({
    description: 'Idempotency key: made once when the workout is opened, sent again on retries',
  })
  @IsUUID()
  clientId: string;

  @ApiProperty() @IsUUID() userProgramId: string;
  @ApiProperty() @IsUUID() sessionId: string;
  @ApiProperty({ enum: READINESS_VALUES }) @IsIn(READINESS_VALUES) readiness: Readiness;
  @ApiProperty({ example: '2026-10-21', description: LOCAL_DATE_HINT })
  @Matches(LOCAL_DATE)
  @IsDateString()
  performedOn: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(20) @Max(300) bodyweightKg?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;

  @ApiProperty({ type: [LoggedExerciseDto] })
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => LoggedExerciseDto)
  exercises: LoggedExerciseDto[];
}

/** "Следующая неделя": the week the athlete means (task 015). */
export class AdvanceWeekDto {
  @ApiProperty({ description: '0-based block of the week to close' })
  @IsInt()
  @Min(0)
  block: number;

  @ApiProperty({ description: '0-based week inside the block' })
  @IsInt()
  @Min(0)
  week: number;
}

// ---------------------------------------------------------------------------
// Outputs
// ---------------------------------------------------------------------------

export class CyclePositionDto {
  @ApiProperty({ description: '0-based block (mesocycle)' }) block: number;
  @ApiProperty({ description: '0-based week inside the block' }) week: number;
  @ApiProperty() weeksPerBlock: number;
  @ApiProperty() blocks: number;
}

export class UserProgramDto {
  @ApiProperty() id: string;
  @ApiProperty() programId: string;
  @ApiProperty() programName: string;
  @ApiProperty() variant: string;
  @ApiProperty() startedOn: string;
  @ApiProperty({ enum: ['active', 'finished', 'abandoned'] }) status: string;
  @ApiProperty({ type: CyclePositionDto }) position: CyclePositionDto;
}

export class PlannedExerciseDto {
  @ApiProperty() sessionExerciseId: string;
  @ApiProperty({ type: ExerciseDto }) exercise: ExerciseDto;
  @ApiProperty({ type: [ExerciseDto] }) alternatives: ExerciseDto[];
  @ApiProperty({ enum: ['main', 'accessory'] }) role: 'main' | 'accessory';
  @ApiPropertyOptional({ type: String, nullable: true }) groupId: string | null;
  @ApiPropertyOptional({ type: SetModifiersDto, nullable: true }) modifiers: SetModifiersDto | null;
  @ApiProperty() sets: number;
  @ApiProperty() repsMin: number;
  @ApiProperty() repsMax: number;
  @ApiProperty() deload: boolean;
  @ApiProperty({
    description: 'No 1RM yet: the user picks a weight, the first session sets the 1RM',
  })
  needsOneRepMax: boolean;
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'kg on the bar / belt' })
  prescribedLoad: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) totalLoad: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Share of 1RM, 0..1' })
  percent: number | null;
  @ApiProperty() belowBodyweight: boolean;
  @ApiPropertyOptional({ type: Number, nullable: true }) oneRepMax: number | null;
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description:
      'Main lift: this week at the 1RM before the last increment (the lowering hint); null without one',
  })
  previousLoad: number | null;
}

export class WeekSessionDto {
  @ApiProperty() sessionId: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: ['done', 'skipped', 'todo'] }) status: 'done' | 'skipped' | 'todo';
}

/** The current week of the block: any order, skips allowed (task 015). */
export class WeekDto {
  @ApiProperty({ description: '0-based block' }) block: number;
  @ApiProperty({ description: '0-based week inside the block' }) week: number;
  @ApiProperty({ type: [WeekSessionDto], description: 'In template order' })
  items: WeekSessionDto[];
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'The first session to do, in template order (a hint, not a queue)',
  })
  next: string | null;
  @ApiProperty({ description: 'Open 10+ days since its first workout: offer the next week' })
  stalled: boolean;
}

export class TodayDto {
  @ApiProperty({ type: UserProgramDto }) userProgram: UserProgramDto;
  @ApiProperty({ type: WeekDto }) week: WeekDto;
  @ApiProperty({ description: 'The session planned below: week.next, or the one asked for' })
  sessionId: string;
  @ApiProperty() sessionKey: string;
  @ApiProperty() sessionName: string;
  @ApiProperty() deloadWeek: boolean;
  @ApiPropertyOptional({ type: Number, nullable: true }) bodyweightKg: number | null;
  @ApiProperty({ type: [PlannedExerciseDto] }) exercises: PlannedExerciseDto[];
  @ApiProperty({
    type: [CycleWeekDto],
    description: 'Wave of the running variant, a week per entry; position marks the current week',
  })
  cycle: CycleWeekDto[];
  @ApiProperty({ description: 'A wave review of the block that ended waits for a decision' })
  hasPendingReview: boolean;
}

export class ExerciseResultDto {
  @ApiProperty() exerciseId: string;
  @ApiProperty({ enum: ['complete', 'nearMiss', 'miss', 'firstSession'] }) outcome: string;
  @ApiProperty() missedReps: number;
  @ApiPropertyOptional({ type: Number, nullable: true }) oneRepMaxBefore: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) oneRepMaxAfter: number | null;
}

export class WorkoutResultDto {
  @ApiProperty() workoutId: string;
  @ApiProperty({ type: [ExerciseResultDto] }) results: ExerciseResultDto[];
  @ApiProperty({ type: UserProgramDto }) userProgram: UserProgramDto;
}

export class AdvanceWeekResultDto {
  @ApiProperty({ type: UserProgramDto }) userProgram: UserProgramDto;
  @ApiProperty({ type: [String], description: 'Sessions of that week marked as skipped' })
  skipped: string[];
}

export class OneRepMaxDto {
  @ApiProperty() exerciseId: string;
  @ApiProperty() value: number;
  @ApiProperty() updatedAt: string;
}
