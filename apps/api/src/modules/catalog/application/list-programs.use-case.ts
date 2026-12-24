import {
  DAYS_ANSWERS,
  EXPERIENCE_ANSWERS,
  PROGRAM_GOALS,
  programSessionMinutes,
  nearestProgram,
  recommendPrograms,
  type Locale,
  type ProgramAnswers,
} from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { InvalidAnswersError } from '../domain/errors.js';
import { PROGRAM_REPOSITORY, type ProgramRepository } from '../domain/ports.js';
import { toSummaryView, type ProgramSummaryView, type RecommendationView } from './views.js';

export interface ProgramFilters {
  goal?: string;
  level?: string;
  days?: number;
}

/**
 * Published author and base programmes for everyone (every one for the admin, flagged), custom
 * ones only for their owner; by goal, level and days a week (task 033).
 */
@Injectable()
export class ListPrograms {
  constructor(@Inject(PROGRAM_REPOSITORY) private readonly programs: ProgramRepository) {}

  async execute(
    userId: Id,
    locale: Locale,
    filters: ProgramFilters = {},
    admin = false,
  ): Promise<ProgramSummaryView[]> {
    const rows = await this.programs.listVisible(userId, { ...filters, admin });
    return rows.map((p) =>
      toSummaryView(p, locale, p.sessionCount, programSessionMinutes(p.variants[0], p.slots)),
    );
  }
}

/**
 * "Подобрать программу" (task 033, SPEC programs 4): up to three published catalogue programmes
 * for the three answers, best first — core's recommendPrograms.
 */
@Injectable()
export class RecommendPrograms {
  constructor(@Inject(PROGRAM_REPOSITORY) private readonly programs: ProgramRepository) {}

  async execute(
    userId: Id,
    answers: Record<string, unknown>,
    locale: Locale,
  ): Promise<RecommendationView[]> {
    const parsed = parseAnswers(answers);
    const catalogue = (await this.programs.listVisible(userId)).filter((p) => p.ownerId === null);
    const found = recommendPrograms(catalogue, parsed);
    // The goal has none: the nearest of the others, never an empty answer (task 062).
    const near = found.length === 0 ? nearestProgram(catalogue, parsed) : null;
    return (near ? [near] : found).map((r) => ({
      program: toSummaryView(
        r.program,
        locale,
        r.program.sessionCount,
        programSessionMinutes(r.program.variants[0], r.program.slots),
      ),
      reason: r.reason,
      daysGap: r.daysGap,
      otherGoal: r.otherGoal,
    }));
  }
}

const oneOf = <T extends string>(values: readonly T[], v: unknown): v is T =>
  typeof v === 'string' && (values as readonly string[]).includes(v);

function parseAnswers(a: Record<string, unknown>): ProgramAnswers {
  const { goal, sport, days, experience } = a;
  if (
    !oneOf(PROGRAM_GOALS, goal) ||
    !oneOf(DAYS_ANSWERS, days) ||
    !oneOf(EXPERIENCE_ANSWERS, experience) ||
    (sport !== undefined && sport !== null && typeof sport !== 'string')
  )
    throw new InvalidAnswersError();
  return { goal, days, experience, ...(typeof sport === 'string' && sport && { sport }) };
}
