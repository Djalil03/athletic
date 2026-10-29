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

  /**
   * The client's local «today» (task 058): taken as sent within UTC today ± 1 day (any time zone
   * is), else — or with none — UTC today.
   */
  localToday(date?: string): string {
    const utc = this.utcToday();
    return date && date >= shiftDate(utc, -1) && date <= shiftDate(utc, 1) ? date : utc;
  }
}

const shiftDate = (iso: string, days: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
