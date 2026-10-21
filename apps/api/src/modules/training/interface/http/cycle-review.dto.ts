import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNumber,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { CycleWeekDto } from '../../../catalog/index.js';

const REASONS = [
  'allDone',
  'nearMiss',
  'tiredDays',
  'incomplete',
  'miss',
  'lowered',
  'noOneRepMax',
] as const;
type Reason = (typeof REASONS)[number];

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

export class ReviewDecisionInputDto {
  @ApiProperty() @IsUUID() exerciseId: string;

  @ApiProperty({ description: 'kg, one of the options of that lift (0 = keep)' })
  @IsNumber()
  @Min(-50)
  @Max(50)
  increment: number;
}

export class DecideCycleReviewDto {
  @ApiProperty({ type: [ReviewDecisionInputDto], description: 'Every lift of the review, once' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ReviewDecisionInputDto)
  decisions: ReviewDecisionInputDto[];
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

export class ReviewReadinessDto {
  @ApiProperty() green: number;
  @ApiProperty() orange: number;
  @ApiProperty() red: number;
}

/** The facts of one lift over the block, without the deload week (core ReviewFacts). */
export class ReviewFactsDto {
  @ApiProperty() sessionsPlanned: number;
  @ApiProperty() sessionsLogged: number;
  @ApiProperty() setsPlanned: number;
  @ApiProperty({ description: 'Sets with reps ≥ the lower bound and load ≥ the plan' })
  setsDone: number;
  @ApiProperty({ description: 'Most reps short of the lower bound in one session' })
  maxMissedReps: number;
  @ApiProperty({ description: 'Sessions with a set below the planned weight' })
  loweredSessions: number;
  @ApiProperty({ type: ReviewReadinessDto }) readiness: ReviewReadinessDto;
}

export class ReviewPreviewDto {
  @ApiProperty() increment: number;
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'The heaviest week, 0-based' })
  week: number | null;
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'The heaviest week as Today shows it (added weight for pull-ups / dips)',
  })
  topWeekLoadBefore: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) topWeekLoadAfter: number | null;
}

export class CycleReviewExerciseDto {
  @ApiProperty() exerciseId: string;
  @ApiProperty() name: string;
  @ApiProperty() bodyweightLoaded: boolean;
  @ApiProperty({ description: 'A wave lift (pull-ups, dips): shown large' }) wave: boolean;
  @ApiProperty({ type: ReviewFactsDto }) facts: ReviewFactsDto;
  @ApiProperty({ description: 'kg; 0 = keep' }) recommended: number;
  @ApiProperty({ enum: REASONS }) reason: Reason;
  @ApiProperty({
    type: [Number],
    description: 'kg, ascending; a negative one goes back to the weight before the last increment',
  })
  options: number[];
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Current 1RM, total load' })
  oneRepMax: number | null;
  @ApiProperty({ type: [ReviewPreviewDto], description: 'One per option' })
  previews: ReviewPreviewDto[];
}

export class CycleReviewDto {
  @ApiProperty() userProgramId: string;
  @ApiProperty({ description: 'The block that ended, 0-based' }) block: number;
  @ApiProperty() weeksPerBlock: number;
  @ApiProperty({ type: [CycleWeekDto] }) cycle: CycleWeekDto[];
  @ApiProperty({ type: [CycleReviewExerciseDto] }) exercises: CycleReviewExerciseDto[];
}

export class CycleReviewResultExerciseDto {
  @ApiProperty() exerciseId: string;
  @ApiProperty() name: string;
  @ApiProperty({ description: 'kg' }) chosen: number;
  @ApiPropertyOptional({ type: Number, nullable: true }) oneRepMaxBefore: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) oneRepMaxAfter: number | null;
}

export class CycleReviewResultDto {
  @ApiProperty() block: number;
  @ApiProperty({ type: [CycleReviewResultExerciseDto] })
  exercises: CycleReviewResultExerciseDto[];
}
