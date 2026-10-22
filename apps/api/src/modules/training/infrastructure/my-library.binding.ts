import type { Provider } from '@nestjs/common';
import { MyLibraryService } from '../../catalog/index.js';
import { MY_LIBRARY, type MyLibrary } from '../domain/my-library.port.js';

/** The catalog module writes «мои тренировки»; `satisfies` checks its service fits the port. */
export const myLibraryProvider: Provider = {
  provide: MY_LIBRARY,
  useExisting: MyLibraryService satisfies abstract new (...args: never[]) => MyLibrary,
};
