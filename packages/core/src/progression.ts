import { workingLoad, type ExerciseLoadProfile, type LoadSettings, type WorkingLoad } from './load';
import { bestOneRepMax, type PerformedSet } from './strength';

export type RepRange = readonly [min: number, max: number];

/** Wave of rep ranges by week inside a block (e.g. 6–8 → 4–5 → 2–3 → deload). */
export interface RepWaveRule {
  type: 'repWave';
  sets: number;
  weeks: ReadonlyArray<
    { reps: RepRange } | { deload: true; percent?: number; reps?: RepRange; sets?: number }
  >;
  /** Calibration multiplier on top of the formula table. */
  intensity?: number;
}

/** One rep target per block (month), volume grows block to block (e.g. 5×10 → 5×9 → 5×8). */
export interface BlockStepRule {
  type: 'blockStep';
  sets: number;
  repsByBlock: readonly number[];
  intensity?: number;
}

/** Same sets × reps every week; load follows the 1RM as it grows. */
export interface StraightRule {
  type: 'straight';
  sets: number;
  reps: number;
  intensity?: number;
}

/** Fixed % of 1RM by week (classic powerlifting tables). */
export interface PercentWeeksRule {
  type: 'percentWeeks';
  sets: number;
  reps: number;
  percents: readonly number[];
}

export type ProgressionRule = RepWaveRule | BlockStepRule | StraightRule | PercentWeeksRule;

export interface CyclePosition {
  /** 0-based index of the block (mesocycle) inside the programme. */
  block: number;
  /** 0-based week inside the block. */
  week: number;
}

export interface PlanContext {
  oneRepMax: number;
  exercise: ExerciseLoadProfile;
  bodyweight?: number;
  settings?: Partial<LoadSettings>;
}

export interface PlannedExercise {
  sets: number;
  repsMin: number;
  repsMax: number;
  deload: boolean;
  load: WorkingLoad;
}

export const DEFAULT_DELOAD_PERCENT = 0.6;

const at = <T>(list: readonly T[], index: number): T => {
  if (list.length === 0) throw new Error('empty list in progression rule');
  const item = list[((index % list.length) + list.length) % list.length];
  return item as T;
};

/** Reps the load is computed for, given a prescribed range: the rounded-up middle. */
export const loadTargetReps = ([min, max]: RepRange): number => Math.ceil((min + max) / 2);

export function planExercise(
  rule: ProgressionRule,
  position: CyclePosition,
  ctx: PlanContext,
): PlannedExercise {
  const base = {
    oneRepMax: ctx.oneRepMax,
    exercise: ctx.exercise,
    bodyweight: ctx.bodyweight,
    settings: ctx.settings,
  };

  switch (rule.type) {
    case 'repWave': {
      const week = at(rule.weeks, position.week);
      if ('deload' in week) {
        const reps = week.reps ?? firstRange(rule);
        const sets = week.sets ?? rule.sets;
        return {
          sets,
          repsMin: reps[0],
          repsMax: reps[1],
          deload: true,
          load: workingLoad({
            ...base,
            reps: reps[0],
            sets,
            fixedPercent: week.percent ?? DEFAULT_DELOAD_PERCENT,
          }),
        };
      }
      return {
        sets: rule.sets,
        repsMin: week.reps[0],
        repsMax: week.reps[1],
        deload: false,
        load: workingLoad({
          ...base,
          reps: loadTargetReps(week.reps),
          sets: rule.sets,
          intensity: rule.intensity,
        }),
      };
    }
    case 'blockStep': {
      const reps = at(rule.repsByBlock, position.block);
      return {
        sets: rule.sets,
        repsMin: reps,
        repsMax: reps,
        deload: false,
        load: workingLoad({ ...base, reps, sets: rule.sets, intensity: rule.intensity }),
      };
    }
    case 'straight':
      return {
        sets: rule.sets,
        repsMin: rule.reps,
        repsMax: rule.reps,
        deload: false,
        load: workingLoad({ ...base, reps: rule.reps, sets: rule.sets, intensity: rule.intensity }),
      };
    case 'percentWeeks':
      return {
        sets: rule.sets,
        repsMin: rule.reps,
        repsMax: rule.reps,
        deload: false,
        load: workingLoad({
          ...base,
          reps: rule.reps,
          sets: rule.sets,
          fixedPercent: at(rule.percents, position.week),
        }),
      };
  }
}

function firstRange(rule: RepWaveRule): RepRange {
  for (const w of rule.weeks) if ('reps' in w && w.reps && !('deload' in w)) return w.reps;
  return [5, 5];
}

/** Number of weeks in one block of this rule (null = block length comes from the programme). */
export function weeksPerBlock(rule: ProgressionRule): number | null {
  if (rule.type === 'repWave') return rule.weeks.length;
  if (rule.type === 'percentWeeks') return rule.percents.length;
  return null;
}

// ---------------------------------------------------------------------------
// After the session: how did it go and what is the new 1RM?
// ---------------------------------------------------------------------------

export type SessionOutcome = 'complete' | 'nearMiss' | 'miss';

export interface EvaluationSettings {
  /** Missed reps in total (vs. the lower bound) that still count as "fine". */
  nearMissMaxReps: number;
  /**
   * 1RM bump after a fully completed session (share).
   * @deprecated The +2 % per session rule is replaced by progression methods (task 008): for
   * waveReview / none the 1RM does not change inside a block. Unused once the API moves (009).
   */
  completeBump: number;
}

export const DEFAULT_EVALUATION_SETTINGS: EvaluationSettings = {
  nearMissMaxReps: 2,
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- the deprecated rule itself (009 removes it)
  completeBump: 0.02,
};

export interface Evaluation {
  outcome: SessionOutcome;
  missedReps: number;
}

/** Compare performed reps per set with the plan's lower bound. Missing sets count as 0 reps. */
export function evaluateSession(
  planned: Pick<PlannedExercise, 'sets' | 'repsMin'>,
  performedReps: readonly number[],
  settings: Partial<EvaluationSettings> = {},
): Evaluation {
  const { nearMissMaxReps } = { ...DEFAULT_EVALUATION_SETTINGS, ...settings };
  let missed = 0;
  for (let i = 0; i < planned.sets; i++) {
    missed += Math.max(0, planned.repsMin - (performedReps[i] ?? 0));
  }
  const outcome: SessionOutcome =
    missed === 0 ? 'complete' : missed <= nearMissMaxReps ? 'nearMiss' : 'miss';
  return { outcome, missedReps: missed };
}

/**
 * @deprecated Replaced by progression methods (task 008, waveReview / none): inside a block the
 * 1RM no longer follows each session. Kept until the API stops calling it (task 009).
 *
 * New 1RM after a session.
 * - complete → grows by `completeBump` (or to the best set's estimate if that is higher)
 * - nearMiss → unchanged
 * - miss → drops to what the performed sets show (those sets went to failure)
 * Deload sessions never change it.
 */
export function nextOneRepMax(
  current: number,
  evaluation: Evaluation,
  performed: readonly PerformedSet[],
  opts: { deload?: boolean; settings?: Partial<EvaluationSettings> } = {},
): number {
  if (opts.deload) return current;
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- the deprecated rule itself (009 removes it)
  const { completeBump } = { ...DEFAULT_EVALUATION_SETTINGS, ...opts.settings };
  const shown = bestOneRepMax(performed);
  switch (evaluation.outcome) {
    case 'complete':
      return Math.max(current * (1 + completeBump), shown);
    case 'nearMiss':
      return current;
    case 'miss':
      return shown > 0 ? Math.min(current, shown) : current;
  }
}

// ---------------------------------------------------------------------------
// The whole macrocycle at once (admin preview of a rule)
// ---------------------------------------------------------------------------

export interface CycleRow extends PlannedExercise, CyclePosition {}

/** Every week of every block planned with the same 1RM — what the rule prescribes over a cycle. */
export function planCycle(
  rule: ProgressionRule,
  shape: { blocks: number; weeksPerBlock: number },
  ctx: PlanContext,
): CycleRow[] {
  const rows: CycleRow[] = [];
  for (let block = 0; block < shape.blocks; block++) {
    for (let week = 0; week < shape.weeksPerBlock; week++) {
      rows.push({ block, week, ...planExercise(rule, { block, week }, ctx) });
    }
  }
  return rows;
}

// ---------------------------------------------------------------------------
// The cycle wave: phase and intensity of every week (the app's CycleWave, the admin preview)
// ---------------------------------------------------------------------------

export type CyclePhase = 'accumulation' | 'intensification' | 'realization' | 'deload';
export const CYCLE_PHASES = [
  'accumulation',
  'intensification',
  'realization',
  'deload',
] as const satisfies readonly CyclePhase[];

export interface CycleWeek {
  phase: CyclePhase;
  /** Share of 1RM the week prescribes (no repTolerance: the shape of the rule, not of a lift). */
  percent: number;
}

const WORK_PHASES = ['accumulation', 'intensification', 'realization'] as const;
const workPhase = (index: number): CyclePhase =>
  WORK_PHASES[Math.min(Math.max(index, 0), WORK_PHASES.length - 1)] ?? 'realization';

/** Which phase a week is in. The only place that decides it — the web gets phases from here. */
function phaseOf(rule: ProgressionRule, { block, week }: CyclePosition): CyclePhase {
  switch (rule.type) {
    case 'repWave': {
      // Deload weeks are deloads; the work weeks go accumulation → intensification → realization.
      const index = ((week % rule.weeks.length) + rule.weeks.length) % rule.weeks.length;
      if ('deload' in at(rule.weeks, index)) return 'deload';
      return workPhase(rule.weeks.slice(0, index).filter((w) => !('deload' in w)).length);
    }
    case 'blockStep':
      // A phase per block: 10s → 9s → 8s.
      return workPhase(block % Math.max(rule.repsByBlock.length, 1));
    case 'percentWeeks':
      return workPhase(week % Math.max(rule.percents.length, 1));
    case 'straight':
      return 'accumulation';
  }
}

const OUTLINE_CONTEXT: PlanContext = { oneRepMax: 100, exercise: { bodyweightLoaded: false } };

/** One entry per week of the whole macrocycle, block by block. */
export function cycleOutline(
  rule: ProgressionRule,
  weeksPerBlock: number,
  blocks: number,
): CycleWeek[] {
  return planCycle(rule, { blocks, weeksPerBlock }, OUTLINE_CONTEXT).map((row) => ({
    phase: phaseOf(rule, row),
    percent: row.load.percent,
  }));
}

/** The part of a programme template the wave needs. */
export interface CycleSource {
  weeksPerBlock: number;
  blocks: number;
  /** Sessions and their slots in position order. */
  sessions: ReadonlyArray<{
    exercises: ReadonlyArray<{
      role: 'main' | 'accessory';
      rules: Readonly<Record<string, ProgressionRule>>;
    }>;
  }>;
}

/**
 * The programme's wave for a variant: the outline of its first main exercise (the first slot
 * with a rule for that variant, if no main one has it). Empty when no slot has such a rule.
 */
export function programCycle(program: CycleSource, variant: string): CycleWeek[] {
  const slots = program.sessions.flatMap((s) => s.exercises);
  const lead =
    slots.find((s) => s.role === 'main' && s.rules[variant]) ?? slots.find((s) => s.rules[variant]);
  const rule = lead?.rules[variant];
  return rule ? cycleOutline(rule, program.weeksPerBlock, program.blocks) : [];
}
