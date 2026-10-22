import { Module } from '@nestjs/common';
import {
  CreateExercise,
  DeleteExercise,
  ListAdminExercises,
  ListUserExercises,
  PublishExercise,
  ReplaceExercise,
  UpdateExerciseTranslation,
} from './application/admin/exercise-admin.use-cases.js';
import {
  CreateOwnExercise,
  DeleteOwnExercise,
  UpdateOwnExercise,
} from './application/own-exercise.use-cases.js';
import {
  CreateProgram,
  DeleteProgram,
  GetAdminProgram,
  ListAdminPrograms,
  ReplaceProgram,
  SetProgramPublished,
} from './application/admin/program-admin.use-cases.js';
import { CatalogReaderService } from './application/catalog-reader.service.js';
import { CopyProgram } from './application/copy-program.use-case.js';
import { ExerciseLookup } from './application/exercise-lookup.js';
import { GetProgram } from './application/get-program.use-case.js';
import { GetExercise, SearchExercises } from './application/search-exercises.use-case.js';
import { ListPrograms, RecommendPrograms } from './application/list-programs.use-case.js';
import { MyLibraryService } from './application/my-library.service.js';
import { DrizzleMyLibraryRepository } from './infrastructure/drizzle-my-library.repository.js';
import { EXERCISE_REPOSITORY, MY_LIBRARY_REPOSITORY, PROGRAM_REPOSITORY } from './domain/ports.js';
import { DrizzleExerciseRepository } from './infrastructure/drizzle-exercise.repository.js';
import { DrizzleProgramRepository } from './infrastructure/drizzle-program.repository.js';
import {
  AdminExercisesController,
  AdminProgramsController,
} from './interface/http/admin-catalog.controller.js';
import { CatalogController } from './interface/http/catalog.controller.js';
import { OwnExercisesController } from './interface/http/own-exercises.controller.js';

/** Exercises, programme templates and their translations; editing them under /admin. */
@Module({
  controllers: [
    CatalogController,
    OwnExercisesController,
    AdminExercisesController,
    AdminProgramsController,
  ],
  providers: [
    { provide: EXERCISE_REPOSITORY, useClass: DrizzleExerciseRepository },
    { provide: PROGRAM_REPOSITORY, useClass: DrizzleProgramRepository },
    { provide: MY_LIBRARY_REPOSITORY, useClass: DrizzleMyLibraryRepository },
    MyLibraryService,
    ExerciseLookup,
    SearchExercises,
    GetExercise,
    ListPrograms,
    RecommendPrograms,
    GetProgram,
    CopyProgram,
    CatalogReaderService,
    ListAdminExercises,
    CreateExercise,
    ReplaceExercise,
    DeleteExercise,
    ListUserExercises,
    PublishExercise,
    UpdateExerciseTranslation,
    CreateOwnExercise,
    UpdateOwnExercise,
    DeleteOwnExercise,
    ListAdminPrograms,
    GetAdminProgram,
    CreateProgram,
    ReplaceProgram,
    SetProgramPublished,
    DeleteProgram,
  ],
  exports: [CatalogReaderService, MyLibraryService],
})
export class CatalogModule {}
