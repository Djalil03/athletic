import { READINESS_VALUES, type Readiness } from '@athletic/core';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsBoolean,
  IsIn,
  IsISO8601,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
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

/** A set as the notebook logged it (task 016). */
export class LoggedSetDto extends SetInputDto {
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Rest before the set, seconds; kept only within 15–900',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(86_400)
  restSeconds?: number | null;

  @ApiPropertyOptional({
    enum: ['working', 'warmup'],
    default: 'working',
    description: 'warmup: kept, but not in the 1RM, the progression, records or the tonnage',
  })
  @IsOptional()
  @IsIn(['working', 'warmup'])
  kind?: 'working' | 'warmup';
}

export class LoggedExerciseDto {
  @ApiPropertyOptional({
    description:
      'The slot it was done in (a template slot or an own one of their version); absent for an exercise added during the workout',
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  sessionExerciseId?: string;
  @ApiProperty({ description: 'The exercise actually done: any exercise of the catalogue' })
  @IsUUID()
  exerciseId: string;

  @ApiProperty({ type: [LoggedSetDto], description: '0–20 sets' })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => LoggedSetDto)
  sets: LoggedSetDto[];
}

export class LogWorkoutDto {
  @ApiProperty({
    description: 'Idempotency key: made once when the workout is opened, sent again on retries',
  })
  @IsUUID()
  clientId: string;

  @ApiPropertyOptional({
    enum: ['program', 'free'],
    default: 'program',
    description: 'free: outside any programme, no userProgramId / sessionId, no week, no 1RM',
  })
  @IsOptional()
  @IsIn(['program', 'free'])
  kind?: 'program' | 'free';

  @ApiPropertyOptional({
    description: 'When the notebook was opened (ISO time): the duration of the workout',
  })
  @IsOptional()
  @IsISO8601()
  startedAt?: string;

  @ApiPropertyOptional({ description: 'Required for a programme workout' })
  @ValidateIf((o: LogWorkoutDto) => o.kind !== 'free')
  @IsUUID()
  userProgramId?: string;

  @ApiPropertyOptional({ description: 'Required for a programme workout' })
  @ValidateIf((o: LogWorkoutDto) => o.kind !== 'free')
  @IsUUID()
  sessionId?: string;

  @ApiPropertyOptional({ enum: READINESS_VALUES, description: 'Required for a programme workout' })
  @ValidateIf((o: LogWorkoutDto) => o.kind !== 'free' || o.readiness !== undefined)
  @IsIn(READINESS_VALUES)
  readiness?: Readiness;
  @ApiProperty({ example: '2026-10-21', description: LOCAL_DATE_HINT })
  @Matches(LOCAL_DATE)
  @IsDateString()
  performedOn: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(20) @Max(300) bodyweightKg?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;

  @ApiPropertyOptional({
    description:
      'A free workout started from «моя тренировка» (task 037): its slots (sessionExerciseId) move their own weights',
  })
  @IsOptional()
  @IsUUID()
  sourceSessionId?: string;

  @ApiProperty({
    type: [LoggedExerciseDto],
    description: 'In the order done; a slot left out was not done',
  })
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => LoggedExerciseDto)
  exercises: LoggedExerciseDto[];
}

/** A saved set as corrected (task 018). */
export class SetCorrectionDto extends SetInputDto {
  @ApiProperty() @IsUUID() setLogId: string;
}

/** Correcting a saved workout: weights, reps and the note; nothing added or removed. */
export class EditWorkoutDto {
  @ApiProperty({ type: [SetCorrectionDto] })
  @IsArray()
  @ArrayMaxSize(400)
  @ValidateNested({ each: true })
  @Type(() => SetCorrectionDto)
  sets: SetCorrectionDto[];

  @ApiPropertyOptional({ type: String, nullable: true, description: 'null clears it' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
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
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'null: endless (own programme)',
  })
  blocks: number | null;
}

export class UserProgramDto {
  @ApiProperty() id: string;
  @ApiProperty() programId: string;
  @ApiProperty() programName: string;
  @ApiProperty() variant: string;
  @ApiProperty() startedOn: string;
  @ApiProperty({ enum: ['active', 'finished', 'abandoned'] }) status: string;
  @ApiProperty({ type: CyclePositionDto }) position: CyclePositionDto;
  @ApiProperty({ description: 'Edits of the athlete’s own version that apply (task 017)' })
  overridesCount: number;
}

export class LastSetDto {
  @ApiProperty({ description: 'kg on the bar / belt' }) load: number;
  @ApiProperty() reps: number;
  @ApiPropertyOptional({ type: Number, nullable: true }) restSeconds: number | null;
}

/** "В прошлый раз": the last workout (any kind) with the exercise (task 016). */
export class LastTimeDto {
  @ApiProperty() performedOn: string;
  @ApiProperty({ type: [LastSetDto] }) sets: LastSetDto[];
}

/** A weight slot without a weight for its exercise: "Подбери вес на {targetReps} повторений". */
export class PickWeightDto {
  @ApiProperty() targetReps: number;
}

export class WarmupSetDto {
  @ApiProperty({ description: 'kg on the bar / belt' }) load: number;
  @ApiProperty() reps: number;
  @ApiProperty({ description: 'Of the working weight, %' }) percent: number;
}

export class PlannedExerciseDto {
  @ApiProperty({
    description: 'The slot id: a template slot, or an own slot of their version (source: added)',
  })
  sessionExerciseId: string;
  @ApiProperty({
    enum: ['template', 'added'],
    description: 'added: a slot of the athlete’s own — sets only, no reps or weight',
  })
  source: 'template' | 'added';
  @ApiProperty({ type: ExerciseDto }) exercise: ExerciseDto;
  @ApiProperty({ type: [ExerciseDto] }) alternatives: ExerciseDto[];
  @ApiProperty({ enum: ['main', 'accessory'] }) role: 'main' | 'accessory';
  @ApiPropertyOptional({ type: String, nullable: true }) groupId: string | null;
  @ApiPropertyOptional({ type: SetModifiersDto, nullable: true }) modifiers: SetModifiersDto | null;
  @ApiProperty() sets: number;
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Null for an own slot' })
  repsMin: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Null for an own slot' })
  repsMax: number | null;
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
  @ApiPropertyOptional({
    enum: ['double', 'linear'],
    nullable: true,
    description: 'The slot’s weight grows by its own rule (no 1RM); null — planned from the 1RM',
  })
  weightRule: 'double' | 'linear' | null;
  @ApiPropertyOptional({
    type: PickWeightDto,
    nullable: true,
    description: 'A weight slot with no weight for this exercise yet: the athlete picks one',
  })
  pickWeight: PickWeightDto | null;
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: '"Снизить до … кг?" waiting for an answer (POST /me/slot-loads/:slotId/rollback)',
  })
  pendingRollback: number | null;
  @ApiPropertyOptional({ type: LastTimeDto, nullable: true }) lastTime: LastTimeDto | null;
  @ApiProperty({ description: 'The rest to aim for after a set, seconds (SPEC app-v2 W7)' })
  restTarget: number;
  @ApiPropertyOptional({
    type: [WarmupSetDto],
    nullable: true,
    description:
      'The warm-up that comes by itself (first compound lift on iron, 40 kg+); else null',
  })
  autoWarmup: WarmupSetDto[] | null;
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'The best 1RM estimate of the exercise so far (records); null the first time',
  })
  bestOneRepMaxBefore: number | null;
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
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Local date of the week’s first workout; null before it',
  })
  startedOn: string | null;
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Days since the week’s first workout; null before it',
  })
  days: number | null;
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
  @ApiProperty({ description: 'About how long the session takes, minutes (SPEC app-v2 H2)' })
  durationMinutes: number;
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
  @ApiProperty({ description: 'Place of the exercise in the workout' }) position: number;
  @ApiProperty({ enum: ['complete', 'nearMiss', 'miss', 'firstSession'] }) outcome: string;
  @ApiProperty() missedReps: number;
  @ApiPropertyOptional({ type: Number, nullable: true }) oneRepMaxBefore: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) oneRepMaxAfter: number | null;
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'A double / linear slot: the weight of the next session, kg on the bar / belt',
  })
  nextLoad: number | null;
  @ApiPropertyOptional({
    enum: ['increase', 'hold', 'rollback', 'start'],
    nullable: true,
    description:
      'start: the first session with the exercise set the weight; rollback: pendingRollback is offered in the plan, the weight waits for the answer',
  })
  suggestion: 'increase' | 'hold' | 'rollback' | 'start' | null;
  @ApiProperty({ description: 'A set beat the best 1RM estimate of the exercise before' })
  isPr: boolean;
}

export class PersonalRecordDto {
  @ApiProperty() exerciseId: string;
  @ApiProperty({ description: 'The 1RM estimate of the best set, kg' }) oneRepMax: number;
}

export class WorkoutResultDto {
  @ApiProperty() workoutId: string;
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'From startedAt, else from the rests and the sets; null when not known',
  })
  durationMinutes: number | null;
  @ApiProperty({ description: 'kg lifted in the working sets (with body weight for pull-ups)' })
  tonnage: number;
  @ApiProperty({ type: [PersonalRecordDto], description: 'One per exercise that set a record' })
  records: PersonalRecordDto[];
  @ApiProperty({
    type: [ExerciseResultDto],
    description: 'Per slot done; added exercises and free workouts have none',
  })
  results: ExerciseResultDto[];
  @ApiPropertyOptional({
    type: UserProgramDto,
    nullable: true,
    description: 'Null for a free workout',
  })
  userProgram: UserProgramDto | null;
}

export class EditedWorkoutDto {
  @ApiProperty() workoutId: string;
  @ApiProperty({ type: [ExerciseResultDto], description: 'Recomputed from the corrected sets' })
  results: ExerciseResultDto[];
}

export class AdvanceWeekResultDto {
  @ApiProperty({ type: UserProgramDto }) userProgram: UserProgramDto;
  @ApiProperty({ type: [String], description: 'Sessions of that week marked as skipped' })
  skipped: string[];
}

export class RollbackDecisionDto {
  @ApiProperty({ description: 'true: go on with the lower weight; false: keep the weight' })
  @IsBoolean()
  accept: boolean;
}

/** A slot's working weight (double / linear, task 032). */
export class SlotLoadDto {
  @ApiProperty() slotId: string;
  @ApiProperty() exerciseId: string;
  @ApiProperty({ description: 'kg on the bar / belt' }) load: number;
  @ApiProperty() failuresInRow: number;
  @ApiPropertyOptional({ type: Number, nullable: true }) pendingRollback: number | null;
}

export class OneRepMaxDto {
  @ApiProperty() exerciseId: string;
  @ApiProperty() value: number;
  @ApiProperty() updatedAt: string;
}
