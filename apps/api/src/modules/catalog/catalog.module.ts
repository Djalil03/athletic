import { Module } from '@nestjs/common';
import { CatalogReaderService } from './application/catalog-reader.service.js';
import { CopyProgram } from './application/copy-program.use-case.js';
import { ExerciseLookup } from './application/exercise-lookup.js';
import { GetProgram } from './application/get-program.use-case.js';
import { ListExercises } from './application/list-exercises.use-case.js';
import { ListPrograms } from './application/list-programs.use-case.js';
import { EXERCISE_REPOSITORY, PROGRAM_REPOSITORY } from './domain/ports.js';
import { DrizzleExerciseRepository } from './infrastructure/drizzle-exercise.repository.js';
import { DrizzleProgramRepository } from './infrastructure/drizzle-program.repository.js';
import { CatalogController } from './interface/http/catalog.controller.js';

/** Exercises, programme templates and their translations. */
@Module({
  controllers: [CatalogController],
  providers: [
    { provide: EXERCISE_REPOSITORY, useClass: DrizzleExerciseRepository },
    { provide: PROGRAM_REPOSITORY, useClass: DrizzleProgramRepository },
    ExerciseLookup,
    ListExercises,
    ListPrograms,
    GetProgram,
    CopyProgram,
    CatalogReaderService,
  ],
  exports: [CatalogReaderService],
})
export class CatalogModule {}
