import { EQUIPMENT } from './catalog';

/**
 * The programme catalogue (task 033, SPEC programs 4): what a programme is for, who it suits, and
 * the three-question pick — goal, days a week, experience — that puts 1–3 programmes first.
 */

export const PROGRAM_GOALS = ['mass', 'strength', 'fitness', 'sport'] as const;
export type ProgramGoal = (typeof PROGRAM_GOALS)[number];

/** In order: a level below is index − 1. */
export const PROGRAM_LEVELS = ['novice', 'intermediate', 'advanced'] as const;
export type ProgramLevel = (typeof PROGRAM_LEVELS)[number];

/** "Сколько дней в неделю готов": 2 / 3 / 4 / 5–6. */
export const DAYS_ANSWERS = ['2', '3', '4', '5-6'] as const;
export type DaysAnswer = (typeof DAYS_ANSWERS)[number];

/** "Опыт": less than a year, 1–3 years, more than 3. */
export const EXPERIENCE_ANSWERS = ['under1', '1to3', 'over3'] as const;
export type ExperienceAnswer = (typeof EXPERIENCE_ANSWERS)[number];

const LEVEL_OF: Record<ExperienceAnswer, ProgramLevel> = {
  under1: 'novice',
  '1to3': 'intermediate',
  over3: 'advanced',
};

export const PROGRAM_META_LIMITS = { days: [1, 7], sessionMinutes: [10, 240] } as const;

/** What the catalogue card and the pick read (with translations of `fitsIf` aside). */
export interface ProgramMeta {
  goal: ProgramGoal | null;
  level: ProgramLevel | null;
  /** e.g. [3, 6]: the programme has a 3-day and a 6-day way. */
  daysPerWeek: readonly number[];
  /** About how long a session takes. */
  sessionMinutes: number | null;
  /** What the gym needs (catalog.ts equipment keys). */
  equipment: readonly string[];
}

const intIn = (v: number, [min, max]: readonly [number, number]) =>
  Number.isInteger(v) && v >= min && v <= max;

/** `path:code` errors of the catalogue fields, as validateRule reports them. */
export function validateProgramMeta(meta: Partial<Record<keyof ProgramMeta, unknown>>): string[] {
  const errors: string[] = [];
  const { goal, level, daysPerWeek, sessionMinutes, equipment } = meta;
  if (goal != null && !PROGRAM_GOALS.includes(goal as ProgramGoal)) errors.push('goal:invalid');
  if (level != null && !PROGRAM_LEVELS.includes(level as ProgramLevel))
    errors.push('level:invalid');
  if (!Array.isArray(daysPerWeek)) errors.push('daysPerWeek:invalid');
  else {
    daysPerWeek.forEach((d: unknown, i) => {
      if (typeof d !== 'number' || !intIn(d, PROGRAM_META_LIMITS.days))
        errors.push(`daysPerWeek.${String(i)}:out_of_range`);
      else if (daysPerWeek.indexOf(d) !== i) errors.push(`daysPerWeek.${String(i)}:duplicate`);
    });
  }
  if (
    sessionMinutes != null &&
    (typeof sessionMinutes !== 'number' ||
      !intIn(sessionMinutes, PROGRAM_META_LIMITS.sessionMinutes))
  )
    errors.push('sessionMinutes:out_of_range');
  if (!Array.isArray(equipment)) errors.push('equipment:invalid');
  else
    equipment.forEach((e: unknown, i) => {
      if (!EQUIPMENT.includes(e as never)) errors.push(`equipment.${String(i)}:invalid`);
    });
  return errors;
}

/** What a programme still lacks before it can be published: the pick needs these. */
export function publishBlockers(meta: ProgramMeta): string[] {
  const errors: string[] = [];
  if (meta.goal === null) errors.push('goal:required');
  if (meta.level === null) errors.push('level:required');
  if (meta.daysPerWeek.length === 0) errors.push('daysPerWeek:required');
  return errors;
}

export interface ProgramAnswers {
  goal: ProgramGoal;
  /** For goal = sport: streetlifting, armwrestling, powerlifting. */
  sport?: string;
  days: DaysAnswer;
  experience: ExperienceAnswer;
}

export interface CatalogProgram {
  goal: ProgramGoal | null;
  sport: string;
  level: ProgramLevel | null;
  daysPerWeek: readonly number[];
}

/** Why the first one fits best: days and level, the days, or the level (else just the goal). */
export type RecommendReason = 'daysAndLevel' | 'days' | 'level' | 'goal';

export interface ProgramRecommendation<P> {
  program: P;
  score: number;
  /** Only for the first one ("Лучше всего подходит, потому что …"). */
  reason: RecommendReason | null;
  /**
   * The programme has no way with the days asked for: the closest one it has, against what was
   * asked ("на 4 дня вместо 3", task 062). null when a way matches.
   */
  daysGap: DaysGap | null;
  /** The goal had no programme: this one is the nearest of the others. */
  otherGoal: boolean;
}

export interface DaysGap {
  /** Days a week the programme offers (the nearest to the answer). */
  offered: number;
  /** The answer as the athlete gave it: '2', '3', '4', '5-6'. */
  wanted: DaysAnswer;
}

const daysOf = (answer: DaysAnswer): number[] => (answer === '5-6' ? [5, 6] : [Number(answer)]);

function rank<P extends CatalogProgram>(
  programs: readonly P[],
  answers: ProgramAnswers,
  limit: number,
  otherGoal: boolean,
): ProgramRecommendation<P>[] {
  const want = daysOf(answers.days);
  const athlete = PROGRAM_LEVELS.indexOf(LEVEL_OF[answers.experience]);
  const scored = programs
    .map((program, order) => {
      const daysExact = program.daysPerWeek.some((d) => want.includes(d));
      const daysNear = program.daysPerWeek.some((d) => want.some((w) => Math.abs(d - w) === 1));
      const level = program.level === null ? -1 : PROGRAM_LEVELS.indexOf(program.level);
      const levelExact = level === athlete;
      const days = daysExact ? 2 : daysNear ? 1 : 0;
      const fit = levelExact ? 2 : level === athlete - 1 ? 1 : 0;
      return { program, order, score: days + fit, daysExact, levelExact };
    })
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit);
  return scored.map((s, i) => {
    const offered = [...s.program.daysPerWeek].sort(
      (a, b) =>
        Math.min(...want.map((w) => Math.abs(a - w))) -
          Math.min(...want.map((w) => Math.abs(b - w))) || a - b,
    )[0];
    return {
      program: s.program,
      score: s.score,
      reason:
        i > 0
          ? null
          : s.daysExact && s.levelExact
            ? 'daysAndLevel'
            : s.daysExact
              ? 'days'
              : s.levelExact
                ? 'level'
                : 'goal',
      daysGap: s.daysExact || offered === undefined ? null : { offered, wanted: answers.days },
      otherGoal,
    };
  });
}

/**
 * Up to `limit` programmes for the answers, best first. The goal must match (for sport also the
 * sport, if named). Days: +2 when the programme has a way with those days, +1 when one off.
 * Level: +2 the athlete's, +1 one below it, 0 above. Ties keep the catalogue order.
 */
export function recommendPrograms<P extends CatalogProgram>(
  programs: readonly P[],
  answers: ProgramAnswers,
  limit = 3,
): ProgramRecommendation<P>[] {
  return rank(
    programs.filter(
      (p) =>
        p.goal === answers.goal &&
        (answers.goal !== 'sport' || !answers.sport || p.sport === answers.sport),
    ),
    answers,
    limit,
    false,
  );
}

/**
 * The goal has nothing to offer: the nearest programme of any other goal, by days and level — one,
 * so that the pick never ends in «программы пока нет» while the catalogue has any (task 062).
 */
export function nearestProgram<P extends CatalogProgram>(
  programs: readonly P[],
  answers: ProgramAnswers,
): ProgramRecommendation<P> | null {
  return rank(programs, answers, 1, true)[0] ?? null;
}
