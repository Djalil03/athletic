import { changeOver, type Change } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { PROGRESS_READER, type ProgressReader } from '../domain/repositories.js';
import { Clock } from './clock.js';

export const SUMMARY_PERIODS = ['month', 'quarter', 'year'] as const;
export type SummaryPeriod = (typeof SUMMARY_PERIODS)[number];

/** «1 мес / 3 мес / год» of the home screen (SPEC app-v2 H5), counted back from today. */
const PERIOD_DAYS: Record<SummaryPeriod, number> = { month: 30, quarter: 90, year: 365 };

export interface TrainingSummaryView {
  period: SummaryPeriod;
  from: string;
  to: string;
  workouts: number;
  /** kg lifted in working sets (weight × reps, with body weight for pull-ups and dips). */
  tonnage: number;
  bodyweight: { value: number | null; change: Change | null };
}

const addDays = (iso: string, days: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** Workouts, tonnage and body weight over the last month, quarter or year (task 048). */
@Injectable()
export class GetTrainingSummary {
  constructor(
    @Inject(PROGRESS_READER) private readonly progress: ProgressReader,
    private readonly clock: Clock,
  ) {}

  async execute(userId: Id, period: SummaryPeriod): Promise<TrainingSummaryView> {
    const days = PERIOD_DAYS[period];
    // A local date may run a day ahead of UTC (as dates are accepted, CLAUDE.md).
    const to = addDays(this.clock.utcToday(), 1);
    const from = addDays(this.clock.utcToday(), -(days - 1));
    const totals = await this.progress.workoutTotals(userId, from, to);
    const points = await this.progress.bodyMetrics(userId, { to });
    const last = points.at(-1);
    return {
      period,
      from,
      to,
      ...totals,
      bodyweight: {
        value: last?.weightKg ?? null,
        change: last
          ? changeOver(
              points.map((p) => ({ date: p.measuredOn, value: p.weightKg })),
              last.weightKg,
              this.clock.utcToday(),
              days,
            )
          : null,
      },
    };
  }
}

/** The days with workouts, for the week strip of the home screen (SPEC app-v2 H1). */
@Injectable()
export class GetTrainingCalendar {
  constructor(@Inject(PROGRESS_READER) private readonly progress: ProgressReader) {}

  execute(userId: Id, from: string, to: string): Promise<string[]> {
    return this.progress.workoutDates(userId, from, to);
  }
}
