import type { Provider } from '@nestjs/common';
import { BodyWeightService } from '../../training/index.js';
import { BODY_WEIGHT_READER, type BodyWeightReader } from '../domain/ports.js';

/** Training keeps the body weight; `satisfies` checks its service still fits the port. */
export const bodyWeightProvider: Provider = {
  provide: BODY_WEIGHT_READER,
  useExisting: BodyWeightService satisfies abstract new (...args: never[]) => BodyWeightReader,
};
