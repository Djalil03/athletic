import {
  CYCLE_PHASES,
  DAYS_ANSWERS,
  EQUIPMENT,
  EXPERIENCE_ANSWERS,
  PROGRAM_GOALS,
  PROGRAM_LEVELS,
  EXERCISE_CATEGORIES,
  EXERCISE_LEVELS,
  FORCES,
  MECHANICS,
  MUSCLE_GROUP_KEYS,
  MUSCLES,
  PROGRESSION_METHOD_TYPES,
  type CyclePhase,
  type Equipment,
  type ExerciseCategory,
  type ExerciseLevel,
  type Force,
  type Mechanic,
  type Muscle,
  type MuscleGroup,
  type ProgramGoal,
  type ProgramLevel,
  type ProgressionMethodType,
} from '@athletic/core';
import { ApiExtraModels, ApiProperty, ApiPropertyOptional, getSchemaPath } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  Allow,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** A query parameter given once arrives as a string, given twice as an array. */
const toArray = ({ value }: { value: unknown }): unknown =>
  value === undefined ? undefined : Array.isArray(value) ? value : [value];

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
  @ApiProperty({ enum: MECHANICS, nullable: true }) mechanic: Mechanic | null;
}

/** GET /exercises (task 025): search, filters, a page at a time. */
export class ExerciseQueryDto {
  @ApiPropertyOptional({ description: 'Name or gym alias; typos forgiven (pg_trgm)' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  query?: string;

  @ApiPropertyOptional({ enum: MUSCLE_GROUP_KEYS, description: 'Primary muscles in the group' })
  @IsOptional()
  @IsIn(MUSCLE_GROUP_KEYS)
  muscleGroup?: MuscleGroup;

  @ApiPropertyOptional({ enum: MUSCLES, description: 'Primary or secondary' })
  @IsOptional()
  @IsIn(MUSCLES)
  muscle?: Muscle;

  @ApiPropertyOptional({ enum: EQUIPMENT, isArray: true, description: 'Uses any of these' })
  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @IsIn(EQUIPMENT, { each: true })
  equipment?: Equipment[];

  @ApiPropertyOptional({ description: 'Only what the gym of the profile has (body-only always)' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  myGym?: boolean;

  @ApiPropertyOptional({
    enum: EXERCISE_CATEGORIES,
    isArray: true,
    description: 'Strength, powerlifting, olympic and strongman when left out',
  })
  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @IsIn(EXERCISE_CATEGORIES, { each: true })
  category?: ExerciseCategory[];

  @ApiPropertyOptional({ enum: EXERCISE_LEVELS })
  @IsOptional()
  @IsIn(EXERCISE_LEVELS)
  level?: ExerciseLevel;

  @ApiPropertyOptional({
    description:
      'Replacing this exercise (task 066): while nothing is typed, the same primary muscles and the same kind of force come first, then the same muscles, then the rest; inside a group the gym first',
  })
  @IsOptional()
  @IsUUID()
  similarTo?: string;

  @ApiPropertyOptional({ description: 'nextCursor of the previous page' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  @ApiPropertyOptional({ enum: ['ru', 'kk', 'en'] })
  @IsOptional()
  @IsIn(['ru', 'kk', 'en'])
  locale?: string;
}

export class ExerciseListItemDto extends ExerciseDto {
  @ApiProperty({ enum: EXERCISE_CATEGORIES }) category: ExerciseCategory;
  @ApiProperty({ enum: EXERCISE_LEVELS, nullable: true }) level: ExerciseLevel | null;
  @ApiProperty({ type: [String], description: 'Paths under /media: start and end of the movement' })
  images: string[];
  @ApiProperty({ type: [String], description: 'Gym names in the shown language' })
  aliases: string[];
  @ApiProperty({ enum: ['machine', 'reviewed'], description: 'machine = «перевод проверяется»' })
  translationStatus: 'machine' | 'reviewed';
  @ApiProperty({ description: 'In my workouts of the last 30 days' }) recent: boolean;
  @ApiProperty({ description: 'My own exercise' }) own: boolean;
}

export class ExercisePageDto {
  @ApiProperty({ type: [ExerciseListItemDto] }) items: ExerciseListItemDto[];
  @ApiProperty({ type: String, nullable: true }) nextCursor: string | null;
}

export class ExerciseCardDto extends ExerciseDto {
  @ApiProperty({ enum: EXERCISE_CATEGORIES }) category: ExerciseCategory;
  @ApiProperty({ enum: EXERCISE_LEVELS, nullable: true }) level: ExerciseLevel | null;
  @ApiProperty({ enum: FORCES, nullable: true }) force: Force | null;
  @ApiProperty({ type: [String] }) images: string[];
  @ApiProperty({ type: [String] }) aliases: string[];
  @ApiProperty({ enum: ['machine', 'reviewed'] }) translationStatus: 'machine' | 'reviewed';
  @ApiProperty() own: boolean;
  @ApiProperty({ type: [String], description: 'How it is done, step by step' }) steps: string[];
  @ApiPropertyOptional({
    type: () => SimilarExerciseDto,
    nullable: true,
    description: 'For an own exercise: a catalogue one that looks the same',
  })
  similarTo: SimilarExerciseDto | null;
}

export class SimilarExerciseDto {
  @ApiProperty() id: string;
  @ApiProperty() slug: string;
  @ApiProperty() name: string;
}

/** POST /me/exercises (task 028): a name and one primary muscle; the rest may wait. */
export class OwnExerciseInputDto {
  @ApiProperty({ example: 'Тяга в кроссовере одной рукой' })
  @IsString()
  @MaxLength(200)
  name: string;

  @ApiProperty({ enum: MUSCLES }) @IsString() primaryMuscle: string;

  @ApiPropertyOptional({ enum: MUSCLES, isArray: true })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  secondaryMuscles?: string[];

  @ApiPropertyOptional({ enum: EQUIPMENT, isArray: true })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  equipment?: string[];

  @ApiPropertyOptional({ description: 'Weighted body-weight lift: 1RM from body weight + belt' })
  @IsOptional()
  @IsBoolean()
  bodyweightLoaded?: boolean;
}

/** PATCH /me/exercises/:id: what is sent changes; hidden takes it out of the search. */
export class OwnExercisePatchDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) name?: string;
  @ApiPropertyOptional({ enum: MUSCLES }) @IsOptional() @IsString() primaryMuscle?: string;
  @ApiPropertyOptional({ enum: MUSCLES, isArray: true })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  secondaryMuscles?: string[];
  @ApiPropertyOptional({ enum: EQUIPMENT, isArray: true })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  equipment?: string[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() bodyweightLoaded?: boolean;
  @ApiPropertyOptional({ description: 'Out of the search, kept for the history' })
  @IsOptional()
  @IsBoolean()
  hidden?: boolean;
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
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'null: endless (own programme)',
  })
  blocks: number | null;
  @ApiProperty() sessionsPerWeek: number;
  @ApiPropertyOptional({ enum: PROGRAM_GOALS, nullable: true }) goal: ProgramGoal | null;
  @ApiPropertyOptional({ enum: PROGRAM_LEVELS, nullable: true }) level: ProgramLevel | null;
  @ApiProperty({ type: [Number] }) daysPerWeek: number[];
  @ApiPropertyOptional({ type: Number, nullable: true }) sessionMinutes: number | null;
  @ApiProperty({ type: [String] }) equipment: string[];
  @ApiProperty({
    description: 'In the catalogue for everyone; false = a draft only the admin sees',
  })
  published: boolean;
  @ApiPropertyOptional({ type: String, nullable: true, description: '«Подходит, если…»' })
  fitsIf: string | null;
}

/** GET /programs filters (task 033). */
export class ProgramQueryDto {
  @ApiPropertyOptional({ enum: PROGRAM_GOALS }) @IsOptional() @IsIn(PROGRAM_GOALS) goal?: string;
  @ApiPropertyOptional({ enum: PROGRAM_LEVELS })
  @IsOptional()
  @IsIn(PROGRAM_LEVELS)
  level?: string;
  @ApiPropertyOptional({ description: 'A way with this many days a week' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  days?: number;
}

/** The three answers of «Подобрать программу»; checked by the server (400 invalid_answers). */
export class RecommendInputDto {
  @ApiProperty({ enum: PROGRAM_GOALS }) @Allow() goal: string;
  @ApiPropertyOptional({ example: 'streetlifting', description: 'For goal = sport' })
  @Allow()
  sport?: string;
  @ApiProperty({ enum: DAYS_ANSWERS }) @Allow() days: string;
  @ApiProperty({ enum: EXPERIENCE_ANSWERS, description: 'under1 / 1to3 / over3 years' })
  @Allow()
  experience: string;
}

export class RecommendationDto {
  @ApiProperty({ type: ProgramSummaryDto }) program: ProgramSummaryDto;
  @ApiPropertyOptional({
    enum: ['daysAndLevel', 'days', 'level', 'goal'],
    nullable: true,
    description: 'Why the first one fits best; null for the others',
  })
  reason: 'daysAndLevel' | 'days' | 'level' | 'goal' | null;
  @ApiProperty({
    type: () => DaysGapDto,
    nullable: true,
    description: 'No way of the programme has the days asked for: its nearest one; else null',
  })
  daysGap: DaysGapDto | null;
  @ApiProperty({ description: 'The asked goal had no programme: this is the nearest of others' })
  otherGoal: boolean;
}

export class DaysGapDto {
  @ApiProperty({ description: 'Days a week the programme offers' }) offered: number;
  @ApiProperty({ enum: ['2', '3', '4', '5-6'], description: 'The answer, as given' })
  wanted: '2' | '3' | '4' | '5-6';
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
