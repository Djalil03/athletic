import { CYCLE_PHASES, READINESS_VALUES, type CyclePhase, type Readiness } from '@athletic/core';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  SUMMARY_PERIODS,
  type SummaryPeriod,
} from '../../application/training-summary.use-cases.js';

const OUTCOMES = ['complete', 'nearMiss', 'miss', 'firstSession'] as const;
type Outcome = (typeof OUTCOMES)[number];

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export class OneRepMaxHistoryQueryDto {
  @ApiProperty() @IsUUID() exerciseId: string;
}

export class BodyMetricsQueryDto {
  @ApiPropertyOptional({ example: '2026-09-01' }) @IsOptional() @IsDateString() from?: string;
  @ApiPropertyOptional({ example: '2026-10-21' }) @IsOptional() @IsDateString() to?: string;
}

export class SummaryQueryDto {
  @ApiProperty({ enum: SUMMARY_PERIODS, example: 'month' })
  @IsIn(SUMMARY_PERIODS)
  period: SummaryPeriod;

  @ApiPropertyOptional({
    example: '2026-10-29',
    description: 'The local today, YYYY-MM-DD; outside UTC today ± 1 day (or none) — UTC today',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string;
}

export class CalendarQueryDto {
  @ApiProperty({ example: '2026-10-26' }) @IsDateString() from: string;
  @ApiProperty({ example: '2026-11-01' }) @IsDateString() to: string;
}

export class WorkoutsQueryDto {
  @ApiPropertyOptional({ description: 'nextCursor of the previous page' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  cursor?: string;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export class ReviewChoiceDto {
  @ApiProperty({ description: 'kg' }) chosen: number;
  @ApiProperty({ description: 'kg' }) recommended: number;
}

export class OneRepMaxPointDto {
  @ApiProperty({ description: "The workout's date, or the day the value was set" }) date: string;
  @ApiProperty({ description: 'Total load, kg' }) value: number;
  @ApiProperty({ enum: ['initial', 'workout', 'manual', 'review'] })
  source: 'initial' | 'workout' | 'manual' | 'review';
  @ApiPropertyOptional({
    type: () => ReviewChoiceDto,
    nullable: true,
    description: 'For source = review: the choice and the recommendation',
  })
  review: ReviewChoiceDto | null;
  @ApiPropertyOptional({ enum: READINESS_VALUES, nullable: true }) readiness: Readiness | null;
  @ApiPropertyOptional({ enum: OUTCOMES, nullable: true }) outcome: Outcome | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) block: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) week: number | null;
  @ApiPropertyOptional({ enum: CYCLE_PHASES, nullable: true }) phase: CyclePhase | null;
}

export class ChangeDto {
  @ApiProperty({ description: 'Counted from this date' }) since: string;
  @ApiProperty() kg: number;
  @ApiProperty({ description: 'Share of the starting value (0.05 = +5 %)' }) percent: number;
}

export class ProgressExerciseDto {
  @ApiProperty() exerciseId: string;
  @ApiProperty() name: string;
  @ApiProperty() bodyweightLoaded: boolean;
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Current 1RM, total load' })
  oneRepMax: number | null;
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Weighted pull-ups / dips: 1RM minus the latest body weight',
  })
  addedOneRepMax: number | null;
  @ApiPropertyOptional({ type: ChangeDto, nullable: true, description: 'Over the last 30 days' })
  change: ChangeDto | null;
  @ApiProperty({ description: 'History points' }) points: number;
  @ApiProperty({ description: 'A main lift of the running programme' }) main: boolean;
}

export class WeightChangeDto {
  @ApiProperty({ description: 'The date the change is counted from' }) since: string;
  @ApiProperty() kg: number;
  @ApiProperty({ description: 'Share of the starting value (0.05 = +5 %)' }) percent: number;
}

export class SummaryBodyweightDto {
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'The last weight entered' })
  value: number | null;
  @ApiPropertyOptional({ type: WeightChangeDto, nullable: true }) change: WeightChangeDto | null;
}

export class TrainingSummaryDto {
  @ApiProperty({ enum: SUMMARY_PERIODS }) period: SummaryPeriod;
  @ApiProperty() from: string;
  @ApiProperty() to: string;
  @ApiProperty() workouts: number;
  @ApiProperty({ description: 'kg lifted in working sets' }) tonnage: number;
  @ApiProperty({ type: SummaryBodyweightDto }) bodyweight: SummaryBodyweightDto;
}

export class TrainingCalendarDto {
  @ApiProperty({ type: [String], description: 'Local dates with workouts, oldest first' })
  dates: string[];
}

export class BodyMetricDto {
  @ApiProperty() measuredOn: string;
  @ApiProperty() weightKg: number;
}

export class HistorySetDto {
  @ApiProperty({ description: 'The set, for PATCH /me/workouts/:id' }) id: string;
  @ApiProperty({ description: 'On the bar / belt' }) load: number;
  @ApiProperty({ description: 'Body weight included for weighted pull-ups / dips' })
  totalLoad: number;
  @ApiProperty() reps: number;
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Rest before the set, s' })
  restSeconds: number | null;
  @ApiProperty({ enum: ['working', 'warmup'], description: 'warmup: counted for nothing (048)' })
  kind: 'working' | 'warmup';
}

export class HistoryExerciseDto {
  @ApiProperty() exerciseId: string;
  @ApiProperty() name: string;
  @ApiProperty({ description: 'Pull-ups / dips: load is the added weight' })
  bodyweightLoaded: boolean;
  @ApiProperty({ type: [HistorySetDto] }) sets: HistorySetDto[];
  @ApiPropertyOptional({
    enum: OUTCOMES,
    nullable: true,
    description:
      'Null for an exercise added during the workout, a free workout, and workouts logged before results were stored',
  })
  outcome: Outcome | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) missedReps: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) oneRepMaxBefore: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) oneRepMaxAfter: number | null;
  @ApiProperty({ description: 'A personal record in this exercise (task 048)' }) isPr: boolean;
}

export class WorkoutHistoryItemDto {
  @ApiProperty() id: string;
  @ApiProperty({
    enum: ['program', 'free', 'skip'],
    description: 'skip: a session of a week the athlete moved on from — no sets',
  })
  kind: 'program' | 'free' | 'skip';
  @ApiProperty() performedOn: string;
  @ApiPropertyOptional({ type: String, nullable: true }) notes: string | null;
  @ApiProperty({
    description: 'Can still be corrected or deleted: the current block, or a recent free one',
  })
  editable: boolean;
  @ApiPropertyOptional({ type: String, nullable: true }) sessionName: string | null;
  @ApiPropertyOptional({ enum: READINESS_VALUES, nullable: true, description: 'Null for a skip' })
  readiness: Readiness | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) block: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) week: number | null;
  @ApiPropertyOptional({ enum: CYCLE_PHASES, nullable: true }) phase: CyclePhase | null;
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Minutes; null if not known' })
  durationMinutes: number | null;
  @ApiProperty({ description: 'kg lifted in the working sets' }) tonnage: number;
  @ApiProperty({ type: [HistoryExerciseDto] }) exercises: HistoryExerciseDto[];
}

export class WorkoutHistoryDto {
  @ApiProperty({ type: [WorkoutHistoryItemDto] }) items: WorkoutHistoryItemDto[];
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Null on the last page' })
  nextCursor: string | null;
}

export class ExerciseHistorySetDto {
  @ApiProperty({ description: 'On the bar / belt' }) load: number;
  @ApiProperty({ description: 'Body weight included for pull-ups and dips' }) totalLoad: number;
  @ApiProperty() reps: number;
}

export class ExerciseHistoryWorkoutDto {
  @ApiProperty({ example: '2026-10-14' }) performedOn: string;
  @ApiProperty({ type: [ExerciseHistorySetDto] }) sets: ExerciseHistorySetDto[];
}

export class ExerciseHistoryPointDto {
  @ApiProperty() performedOn: string;
  @ApiProperty({ description: 'Best e1RM of that workout, from the total load' })
  oneRepMax: number;
}

/** "Моя история" of the exercise card (task 025). */
export class ExerciseHistoryDto {
  @ApiPropertyOptional({ type: ExerciseHistoryWorkoutDto, nullable: true })
  last: ExerciseHistoryWorkoutDto | null;
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Best estimated 1RM over every set (mean of Epley, Brzycki, Lombardi)',
  })
  bestOneRepMax: number | null;
  @ApiProperty({ type: [ExerciseHistoryPointDto], description: 'Up to 30, oldest first' })
  points: ExerciseHistoryPointDto[];
}
