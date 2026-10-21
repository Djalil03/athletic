// Public API of the catalog module for other modules.
export {
  CatalogReaderService,
  type ProgramTemplateView,
} from './application/catalog-reader.service.js';
export type { ExerciseView } from './application/views.js';
export { CatalogModule } from './catalog.module.js';
export type { SetModifiers, SlotRole } from './domain/program.js';
export { CycleWeekDto, ExerciseDto, SetModifiersDto } from './interface/http/catalog.dto.js';
