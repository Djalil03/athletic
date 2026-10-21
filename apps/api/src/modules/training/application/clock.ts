import { Injectable } from '@nestjs/common';
import { isoToday } from '../../../shared/kernel/index.js';

/**
 * Today by UTC: the reference the client's local dates are checked against. A class so that
 * dev scripts can move it (db:seed:history logs workouts months back).
 */
@Injectable()
export class Clock {
  utcToday(): string {
    return isoToday();
  }
}
