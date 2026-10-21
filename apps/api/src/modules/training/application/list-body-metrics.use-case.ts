import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import {
  PROGRESS_READER,
  type BodyMetricPoint,
  type ProgressReader,
} from '../domain/repositories.js';

/** Body weight by day (the last entry of a day), oldest first. */
@Injectable()
export class ListBodyMetrics {
  constructor(@Inject(PROGRESS_READER) private readonly progress: ProgressReader) {}

  execute(userId: Id, range: { from?: string; to?: string }): Promise<BodyMetricPoint[]> {
    return this.progress.bodyMetrics(userId, range);
  }
}
