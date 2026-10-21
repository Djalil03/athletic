import type { Provider } from '@nestjs/common';
import { CatalogReaderService } from '../../catalog/index.js';
import { CATALOG_READER, type CatalogReader } from '../domain/catalog-reader.port.js';

/**
 * The catalog module implements the CatalogReader port; `satisfies` makes the compiler check
 * that its service still fits the port.
 */
export const catalogReaderProvider: Provider = {
  provide: CATALOG_READER,
  useExisting: CatalogReaderService satisfies abstract new (...args: never[]) => CatalogReader,
};
