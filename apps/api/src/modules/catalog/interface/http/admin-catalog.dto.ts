import {
  EQUIPMENT,
  EXERCISE_CATEGORIES,
  EXERCISE_LEVELS,
  EXERCISE_SOURCES,
  FORCES,
  LOCALES,
  MECHANICS,
  MOVEMENTS,
  MUSCLES,
  PROGRAM_GOALS,
  PROGRAM_LEVELS,
  TRANSLATION_STATUSES,
  type ExerciseCategory,
  type ExerciseLevel,
  type ExerciseSource,
  type Force,
  type Locale,
  type Mechanic,
  type ProgramGoal,
  type ProgramLevel,
  type TranslationStatus,
} from '@athletic/core';
import { ApiExtraModels, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PROGRESSION_SCHEMA, ProgressionMethodDto, SetModifiersDto } from './catalog.dto.js';

// Vocabularies and ranges are checked by the domain, which reports them per field;
// the DTOs only check shapes.

// ---------------------------------------------------------------------------
// Exercises
// ---------------------------------------------------------------------------

export class ExerciseTranslationDto {
  @ApiProperty({ enum: LOCALES }) @IsIn(LOCALES) locale: Locale;
  @ApiProperty() @IsString() @MaxLength(120) name: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  technique: string | null;

  @ApiPropertyOptional({ type: [String], description: 'Gym names; left out = as before' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  aliases?: string[];

  @ApiPropertyOptional({ enum: TRANSLATION_STATUSES, description: 'Left out = as before' })
  @IsOptional()
  @IsString()
  status?: TranslationStatus;
}

export class ExerciseTranslationViewDto {
  @ApiProperty({ enum: LOCALES }) locale: Locale;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) technique: string | null;
  @ApiProperty({ type: [String] }) aliases: string[];
  @ApiProperty({ enum: TRANSLATION_STATUSES }) status: TranslationStatus;
}

export class ExerciseInputDto {
  @ApiPropertyOptional({
    description:
      'The updatedAt the form was opened with: a newer record answers 409 changed_meanwhile',
  })
  @IsOptional()
  @IsISO8601()
  expectedUpdatedAt?: string;

  @ApiProperty({ enum: EQUIPMENT, isArray: true })
  @IsArray()
  @IsString({ each: true })
  equipment: string[];

  @ApiProperty({ enum: MUSCLES, isArray: true })
  @IsArray()
  @IsString({ each: true })
  primaryMuscles: string[];

  @ApiProperty({ enum: MUSCLES, isArray: true })
  @IsArray()
  @IsString({ each: true })
  secondaryMuscles: string[];

  @ApiProperty({ enum: MOVEMENTS, isArray: true })
  @IsArray()
  @IsString({ each: true })
  movements: string[];

  @ApiProperty() @IsBoolean() bodyweightLoaded: boolean;

  @ApiProperty({ description: '0.5–1.2: share of the formula load kept for 6+ reps' })
  @IsNumber()
  repTolerance: number;

  // Task 023: the catalogue fields. Left out = as before (a new exercise: the defaults).
  @ApiPropertyOptional({ enum: EXERCISE_CATEGORIES, description: 'Default strength' })
  @IsOptional()
  @IsString()
  category?: ExerciseCategory;

  @ApiPropertyOptional({ enum: EXERCISE_LEVELS, nullable: true })
  @IsOptional()
  @IsString()
  level?: ExerciseLevel | null;

  @ApiPropertyOptional({ enum: MECHANICS, nullable: true })
  @IsOptional()
  @IsString()
  mechanic?: Mechanic | null;

  @ApiPropertyOptional({ enum: FORCES, nullable: true })
  @IsOptional()
  @IsString()
  force?: Force | null;

  @ApiPropertyOptional({ type: [String], description: 'exercises/<slug>/<n>.webp under /media' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];

  @ApiPropertyOptional({ description: 'Out of the search, kept for the history' })
  @IsOptional()
  @IsBoolean()
  hidden?: boolean;

  @ApiProperty({ type: [ExerciseTranslationDto] })
  @IsArray()
  @ArrayMaxSize(LOCALES.length)
  @ValidateNested({ each: true })
  @Type(() => ExerciseTranslationDto)
  translations: ExerciseTranslationDto[];
}

export class CreateExerciseDto extends ExerciseInputDto {
  @ApiProperty({ example: 'one-arm-cable-row', description: 'a-z0-9-, fixed after creation' })
  @IsString()
  @MaxLength(60)
  slug: string;
}

export class ExerciseOwnerDto {
  @ApiProperty() id: string;
  @ApiProperty() email: string;
  @ApiProperty() displayName: string;
}

export class AdminExercisesQueryDto {
  @ApiPropertyOptional({ enum: ['user'], description: 'user: the athletes’ own exercises' })
  @IsOptional()
  @IsIn(['user'])
  source?: 'user';

  @ApiPropertyOptional({
    enum: TRANSLATION_STATUSES,
    description: 'The translation in `locale` has it (task 029)',
  })
  @IsOptional()
  @IsIn(TRANSLATION_STATUSES)
  translationStatus?: TranslationStatus;

  @ApiPropertyOptional({ enum: LOCALES, description: 'For translationStatus; ru by default' })
  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;

  @ApiPropertyOptional({ enum: ['top100'], description: 'Only the 100 most used' })
  @IsOptional()
  @IsIn(['top100'])
  priority?: 'top100';
}

/** PATCH /admin/exercises/:id/translations/:locale (task 029): what is sent changes. */
export class TranslationPatchDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) name?: string;

  @ApiPropertyOptional({ type: [String], description: 'Gym names' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  aliases?: string[];

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Steps, one per line' })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  technique?: string | null;

  @ApiPropertyOptional({ enum: TRANSLATION_STATUSES, description: 'reviewed = «вычитано»' })
  @IsOptional()
  @IsIn(TRANSLATION_STATUSES)
  status?: TranslationStatus;
}

export class AdminExerciseDto {
  @ApiProperty() id: string;
  @ApiProperty({ description: 'ISO time of the last change; send it back as expectedUpdatedAt' })
  updatedAt: string;
  @ApiProperty() slug: string;
  @ApiProperty({ enum: EQUIPMENT, isArray: true }) equipment: string[];
  @ApiProperty({ enum: MUSCLES, isArray: true }) primaryMuscles: string[];
  @ApiProperty({ enum: MUSCLES, isArray: true }) secondaryMuscles: string[];
  @ApiProperty({ enum: MOVEMENTS, isArray: true }) movements: string[];
  @ApiProperty() bodyweightLoaded: boolean;
  @ApiProperty() repTolerance: number;
  @ApiProperty({ enum: EXERCISE_CATEGORIES }) category: ExerciseCategory;
  @ApiProperty({ enum: EXERCISE_LEVELS, nullable: true }) level: ExerciseLevel | null;
  @ApiProperty({ enum: MECHANICS, nullable: true }) mechanic: Mechanic | null;
  @ApiProperty({ enum: FORCES, nullable: true }) force: Force | null;
  @ApiProperty({ type: [String] }) images: string[];
  @ApiProperty({ enum: EXERCISE_SOURCES }) source: ExerciseSource;
  @ApiProperty({ type: String, nullable: true }) sourceRef: string | null;
  @ApiProperty() hidden: boolean;
  @ApiProperty({ description: 'One of the 100 most used: read through first' })
  reviewPriority: boolean;
  @ApiProperty({ type: [ExerciseTranslationViewDto] }) translations: ExerciseTranslationViewDto[];
  @ApiPropertyOptional({
    type: () => ExerciseOwnerDto,
    nullable: true,
    description: 'An athlete’s own exercise (?source=user)',
  })
  owner?: ExerciseOwnerDto | null;
  @ApiPropertyOptional({ description: 'Workouts of the author with it (?source=user)' })
  workouts?: number;
  @ApiProperty({ enum: LOCALES, isArray: true, description: 'Languages without a name' })
  missingLocales: Locale[];
}

// ---------------------------------------------------------------------------
// Programmes
// ---------------------------------------------------------------------------

export class ProgramTranslationDto {
  @ApiProperty({ enum: LOCALES }) @IsIn(LOCALES) locale: Locale;
  @ApiProperty() @IsString() @MaxLength(120) name: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: '«Подходит, если…»' })
  @IsOptional()
  @IsString()
  @MaxLength(400)
  fitsIf?: string | null;
}

export class SessionTranslationDto {
  @ApiProperty({ enum: LOCALES }) @IsIn(LOCALES) locale: Locale;
  @ApiProperty() @IsString() @MaxLength(120) name: string;
}

export class PauseInputDto {
  @ApiProperty() @IsInt() seconds: number;
  @ApiPropertyOptional({ example: 'bottom' }) @IsOptional() @IsString() @MaxLength(40) at?: string;
}

export class SetModifiersInputDto {
  @ApiPropertyOptional({ type: PauseInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PauseInputDto)
  pause?: PauseInputDto;

  @ApiPropertyOptional({ example: '3-1-1-0' }) @IsOptional() @IsString() tempo?: string;
}

export class SlotInputDto {
  @ApiPropertyOptional({ type: String, nullable: true, description: 'null for a new slot' })
  @IsOptional()
  @IsUUID()
  id: string | null;

  @ApiProperty() @IsUUID() exerciseId: string;
  @ApiProperty({ enum: ['main', 'accessory'] }) @IsIn(['main', 'accessory']) role:
    'main' | 'accessory';

  @ApiProperty({ type: [String], description: '"Exercise of choice" swaps' })
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  alternativeIds: string[];

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Same value = superset' })
  @IsOptional()
  @IsString()
  groupId: string | null;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'variant → ProgressionRule (checked with core validateRule)',
  })
  @IsObject()
  rules: Record<string, unknown>;

  @ApiPropertyOptional({ type: SetModifiersInputDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => SetModifiersInputDto)
  modifiers: SetModifiersInputDto | null;
}

export class SessionInputDto {
  @ApiPropertyOptional({ type: String, nullable: true, description: 'null for a new session' })
  @IsOptional()
  @IsUUID()
  id: string | null;

  @ApiProperty({ example: 'A' }) @IsString() key: string;

  @ApiProperty({ type: [SessionTranslationDto] })
  @IsArray()
  @ArrayMaxSize(LOCALES.length)
  @ValidateNested({ each: true })
  @Type(() => SessionTranslationDto)
  translations: SessionTranslationDto[];

  @ApiProperty({ type: [SlotInputDto] })
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => SlotInputDto)
  exercises: SlotInputDto[];
}

export class ProgramInputDto {
  @ApiPropertyOptional({
    description:
      'The updatedAt the form was opened with: a newer record answers 409 changed_meanwhile',
  })
  @IsOptional()
  @IsISO8601()
  expectedUpdatedAt?: string;

  @ApiProperty({ example: 'streetlifting' }) @IsString() @MaxLength(60) slug: string;
  @ApiProperty({ enum: ['author', 'base'] }) @IsIn(['author', 'base']) tier: 'author' | 'base';
  @ApiProperty({ example: 'streetlifting' }) @IsString() @MaxLength(40) sport: string;

  @ApiProperty({ type: [String], example: ['strength', 'volume'] })
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  variants: string[];

  @ApiProperty() @IsInt() weeksPerBlock: number;
  @ApiProperty() @IsInt() blocks: number;

  @ApiPropertyOptional({
    ...PROGRESSION_SCHEMA,
    description:
      'A method per variant, checked by validateProgression. Left out: the current methods stay, new variants get none',
  })
  @IsOptional()
  @IsObject()
  progression?: Record<string, unknown>;

  @ApiProperty({ type: [ProgramTranslationDto] })
  @IsArray()
  @ArrayMaxSize(LOCALES.length)
  @ValidateNested({ each: true })
  @Type(() => ProgramTranslationDto)
  translations: ProgramTranslationDto[];

  @ApiProperty({ type: [SessionInputDto], description: 'In order; existing ones keep their id' })
  @IsArray()
  @ArrayMaxSize(14)
  @ValidateNested({ each: true })
  @Type(() => SessionInputDto)
  sessions: SessionInputDto[];

  @ApiPropertyOptional({
    enum: PROGRAM_GOALS,
    nullable: true,
    description: 'The catalogue (task 033). Left out: stays as it is',
  })
  @IsOptional()
  @IsString()
  goal?: ProgramGoal | null;

  @ApiPropertyOptional({ enum: PROGRAM_LEVELS, nullable: true })
  @IsOptional()
  @IsString()
  level?: ProgramLevel | null;

  @ApiPropertyOptional({ type: [Number], example: [3, 6], description: 'Ways by days a week' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  daysPerWeek?: number[];

  @ApiPropertyOptional({ type: Number, nullable: true, description: 'About how long, minutes' })
  @IsOptional()
  @IsInt()
  sessionMinutes?: number | null;

  @ApiPropertyOptional({ enum: EQUIPMENT, isArray: true, description: 'What the gym needs' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(EQUIPMENT.length)
  @IsString({ each: true })
  equipment?: string[];
}

export class PublishProgramDto {
  @ApiProperty({ description: 'true: «Опубликовать»; false: «Снять» (back to a draft)' })
  @IsBoolean()
  published: boolean;
}

export class AdminSlotDto {
  @ApiProperty() id: string;
  @ApiProperty() position: number;
  @ApiProperty() exerciseId: string;
  @ApiProperty({ enum: ['main', 'accessory'] }) role: 'main' | 'accessory';
  @ApiProperty({ type: [String] }) alternativeIds: string[];
  @ApiPropertyOptional({ type: String, nullable: true }) groupId: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true }) rules: Record<string, unknown>;
  @ApiPropertyOptional({ type: SetModifiersDto, nullable: true }) modifiers: SetModifiersDto | null;
}

export class AdminSessionDto {
  @ApiProperty() id: string;
  @ApiProperty() key: string;
  @ApiProperty() position: number;
  @ApiProperty({ type: [SessionTranslationDto] }) translations: SessionTranslationDto[];
  @ApiProperty({ type: [AdminSlotDto] }) exercises: AdminSlotDto[];
}

@ApiExtraModels(ProgressionMethodDto)
export class AdminProgramDto {
  @ApiProperty() id: string;
  @ApiProperty({ description: 'ISO time of the last change; send it back as expectedUpdatedAt' })
  updatedAt: string;
  @ApiProperty() slug: string;
  @ApiProperty({ enum: ['author', 'base'] }) tier: 'author' | 'base';
  @ApiProperty() sport: string;
  @ApiProperty({ type: [String] }) variants: string[];
  @ApiProperty() weeksPerBlock: number;
  @ApiProperty() blocks: number;
  @ApiProperty(PROGRESSION_SCHEMA) progression: Record<string, ProgressionMethodDto>;
  @ApiProperty({ type: [ProgramTranslationDto] }) translations: ProgramTranslationDto[];
  @ApiProperty({ type: [AdminSessionDto] }) sessions: AdminSessionDto[];
  @ApiPropertyOptional({ enum: PROGRAM_GOALS, nullable: true }) goal: ProgramGoal | null;
  @ApiPropertyOptional({ enum: PROGRAM_LEVELS, nullable: true }) level: ProgramLevel | null;
  @ApiProperty({ type: [Number] }) daysPerWeek: number[];
  @ApiPropertyOptional({ type: Number, nullable: true }) sessionMinutes: number | null;
  @ApiProperty({ type: [String] }) equipment: string[];
  @ApiProperty({
    description: 'In the catalogue for everyone; false = a draft only the admin sees',
  })
  published: boolean;
  @ApiProperty({ description: 'Users running it now' }) activeUsers: number;
  @ApiProperty({ enum: LOCALES, isArray: true, description: 'Languages missing some name' })
  missingLocales: Locale[];
}

// ---------------------------------------------------------------------------
// Errors (bodies of 400 / 409, for typed clients)
// ---------------------------------------------------------------------------

export class FieldErrorDto {
  @ApiProperty({ example: 'sessions.1.exercises.0.rules.strength.weeks.0.reps' }) path: string;
  @ApiProperty({ example: 'min_greater_than_max' }) code: string;
}

export class InvalidDraftDto {
  @ApiProperty({ example: 400 }) statusCode: number;
  @ApiProperty({ enum: ['invalid_exercise', 'invalid_program'] }) message: string;
  @ApiProperty({ type: [FieldErrorDto] }) details: FieldErrorDto[];
}

export class UsedInProgramDto {
  @ApiProperty() id: string;
  @ApiProperty() slug: string;
  @ApiProperty() name: string;
}

export class ExerciseUsageDto {
  @ApiProperty({ type: [UsedInProgramDto] }) programs: UsedInProgramDto[];
  @ApiProperty({ description: 'Logged sets of this exercise' }) loggedSets: number;
}

export class ExerciseInUseDto {
  @ApiProperty({ example: 409 }) statusCode: number;
  @ApiProperty({ enum: ['exercise_in_use'] }) message: string;
  @ApiProperty({ type: ExerciseUsageDto }) details: ExerciseUsageDto;
}

export class ProgramUsageDto {
  @ApiProperty() activeUsers: number;
  @ApiProperty({ description: 'Users who ever started it' }) users: number;
}

export class ProgramInUseDto {
  @ApiProperty({ example: 409 }) statusCode: number;
  @ApiProperty({ enum: ['program_in_use'] }) message: string;
  @ApiProperty({ type: ProgramUsageDto }) details: ProgramUsageDto;
}
