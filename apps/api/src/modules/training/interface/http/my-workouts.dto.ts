import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { ExerciseDto } from '../../../catalog/index.js';
import { PlannedExerciseDto } from './training.dto.js';

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class MyWorkoutExerciseInputDto {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'The slot when it exists (its weight and history point at it); null for a new one',
  })
  @IsOptional()
  @IsUUID()
  id?: string | null;

  @ApiProperty() @IsUUID() exerciseId: string;
  @ApiProperty({ example: 3 }) @IsInt() sets: number;
  @ApiProperty({ example: 8 }) @IsInt() repsMin: number;
  @ApiProperty({ example: 12 }) @IsInt() repsMax: number;
}

/** «Сохранить как мою тренировку»: from a logged workout, or the exercises given. */
export class CreateMyWorkoutDto {
  @ApiProperty({ example: 'Спина и бицепс' }) @IsString() @MaxLength(200) name: string;

  @ApiPropertyOptional({
    description: 'A logged workout: its exercises in order, as many sets, the range 8–12',
  })
  @IsOptional()
  @IsUUID()
  fromWorkoutId?: string;

  @ApiPropertyOptional({ type: [MyWorkoutExerciseInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => MyWorkoutExerciseInputDto)
  exercises?: MyWorkoutExerciseInputDto[];
}

export class UpdateMyWorkoutDto {
  @ApiProperty() @IsString() @MaxLength(200) name: string;

  @ApiProperty({ type: [MyWorkoutExerciseInputDto], description: 'In order' })
  @IsArray()
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => MyWorkoutExerciseInputDto)
  exercises: MyWorkoutExerciseInputDto[];
}

export class MyWorkoutExerciseDto {
  @ApiProperty({ description: 'The slot' }) id: string;
  @ApiProperty({ type: ExerciseDto }) exercise: ExerciseDto;
  @ApiProperty() sets: number;
  @ApiProperty() repsMin: number;
  @ApiProperty() repsMax: number;
}

export class MyWorkoutDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: [MyWorkoutExerciseDto] }) exercises: MyWorkoutExerciseDto[];
  @ApiProperty({ description: 'Own programmes it is in: it cannot be deleted while it is' })
  inPrograms: number;
}

/** «Начать» a workout of one's own: logged as free with sourceSessionId. */
export class MyWorkoutPlanDto {
  @ApiProperty({ description: 'Send it back as sourceSessionId of the free workout' })
  sessionId: string;
  @ApiProperty() name: string;
  @ApiPropertyOptional({ type: Number, nullable: true }) bodyweightKg: number | null;
  @ApiProperty({ type: [PlannedExerciseDto] }) exercises: PlannedExerciseDto[];
}

export class MyProgramInputDto {
  @ApiProperty({ example: 'Мой сплит' }) @IsString() @MaxLength(200) name: string;

  @ApiProperty({ type: [String], description: '«Мои тренировки» in the order of the week, 1–6' })
  @IsArray()
  @ArrayMaxSize(12)
  @IsUUID('all', { each: true })
  sessionIds: string[];

  @ApiProperty({
    enum: ['double', 'none'],
    description: 'double: «Двойная прогрессия»; none: «Просто записывать» (no weight hints)',
  })
  @IsIn(['double', 'none'])
  method: 'double' | 'none';
}

export class CreateMyProgramDto extends MyProgramInputDto {
  @ApiProperty({ example: '2026-10-22', description: 'The athlete’s local date of the start' })
  @Matches(LOCAL_DATE)
  startedOn: string;
}
