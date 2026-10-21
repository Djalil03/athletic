import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsUUID, IsString, Min } from 'class-validator';

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

export class RememberChangesDto {
  @ApiProperty() @IsUUID() workoutId: string;

  @ApiProperty({
    type: [Number],
    description: 'Indexes of the changes in GET /me/workouts/:id/changes to remember',
  })
  @IsArray()
  @ArrayMaxSize(50)
  @IsInt({ each: true })
  @Min(0, { each: true })
  changes: number[];
}

export class ResetOverridesDto {
  @ApiPropertyOptional({
    type: [String],
    description: 'Slots (template or own) back as the author has them; all without a list',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  slotIds?: string[];
}

// ---------------------------------------------------------------------------
// Outputs
// ---------------------------------------------------------------------------

export class NamedExerciseDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
}

/** One change of a workout for "Запомнить в программе?" (task 017). */
export class WorkoutChangeDto {
  @ApiProperty({ description: 'What POST /me/program/overrides takes' }) index: number;
  @ApiProperty({ enum: ['replace', 'hide', 'add', 'reorder', 'sets'] })
  kind: 'replace' | 'hide' | 'add' | 'reorder' | 'sets';
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'The slot; for add, the own slot it would become; null for reorder',
  })
  slotId: string | null;
  @ApiPropertyOptional({
    type: NamedExerciseDto,
    nullable: true,
    description:
      'replace: the new one; hide: the one left out; sets: the slot’s; add: the added one',
  })
  exercise: NamedExerciseDto | null;
  @ApiPropertyOptional({
    type: NamedExerciseDto,
    nullable: true,
    description: 'replace: the one before',
  })
  previous: NamedExerciseDto | null;
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'sets / add: from now on' })
  sets: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'sets: what the plan had' })
  previousSets: number | null;
  @ApiPropertyOptional({
    type: [NamedExerciseDto],
    nullable: true,
    description: 'reorder: the exercises in the new order',
  })
  order: NamedExerciseDto[] | null;
}

/** One edit of the athlete's version of the running programme. */
export class OverrideItemDto {
  @ApiProperty() slotId: string;
  @ApiProperty({ enum: ['template', 'added'] }) source: 'template' | 'added';
  @ApiProperty() sessionId: string;
  @ApiProperty() sessionName: string;
  @ApiProperty({ type: NamedExerciseDto, description: 'Done in the slot now' })
  exercise: NamedExerciseDto;
  @ApiPropertyOptional({
    type: NamedExerciseDto,
    nullable: true,
    description: 'The author’s (template slots only)',
  })
  authorExercise: NamedExerciseDto | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) sets: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) authorSets: number | null;
  @ApiProperty() hidden: boolean;
  @ApiProperty({ description: 'Another place in the session than the author’s' }) moved: boolean;
}
