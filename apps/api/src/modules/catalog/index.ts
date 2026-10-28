// Public API of the catalog module for other modules.
export {
  CatalogReaderService,
  type ProgramTemplateView,
} from './application/catalog-reader.service.js';
export { MyLibraryService } from './application/my-library.service.js';
export type { ExerciseView } from './application/views.js';
export type {
  MyProgramDraft,
  MyProgramMethod,
  MyWorkout,
  MyWorkoutDraft,
} from './domain/my-workout.js';
export { CatalogModule } from './catalog.module.js';
export { PROGRAM_RUNS, type ProgramRuns } from './domain/ports.js';
export type { SetModifiers, SlotRole } from './domain/program.js';
export { CycleWeekDto, ExerciseDto, SetModifiersDto } from './interface/http/catalog.dto.js';
