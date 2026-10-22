import { workingLoad, type ExerciseLoadProfile, type LoadSettings, type WorkingLoad } from './load';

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

/**
 * Double progression (task 031, SPEC programs 3): a rep range; when every planned set reaches the
 * top of it, the weight goes up a step. The weight is the athlete's, per slot — no 1RM.
 */
export interface DoubleRule {
  type: 'double';
  sets: number;
  repsMin: number;
  repsMax: number;
}

/** Linear progression (5×5): every session with all sets done adds a step. No 1RM either. */
export interface LinearRule {
  type: 'linear';
  sets: number;
  reps: number;
}

/** Rules that plan from the 1RM: a share of it by week or block. */
export type OneRepMaxRule = RepWaveRule | BlockStepRule | StraightRule | PercentWeeksRule;

/** Rules that plan from the athlete's working weight in the slot (user_slot_loads, task 032). */
export type WeightRule = DoubleRule | LinearRule;

/** The rules of a programme template (validateRule, the admin editor, the wave). */
export type ProgressionRule = OneRepMaxRule | WeightRule;

export const isWeightRule = (rule: SlotRule): rule is WeightRule =>
  rule.type === 'double' || rule.type === 'linear';
export const isOneRepMaxRule = (rule: SlotRule): rule is OneRepMaxRule =>
  !isWeightRule(rule) && rule.type !== 'free';

/**
 * A slot the athlete added to their own version of the programme (task 014, SPEC notebook P1):
 * a number of sets, no percentages and no 1RM — "в прошлый раз" is the guide. Never in a template.
 */
export interface FreeRule {
  type: 'free';
  sets: number;
}

/** The rule of a slot in an effective session: the template's, or free for an added slot. */
export type SlotRule = ProgressionRule | FreeRule;

export const isFreeRule = (rule: SlotRule): rule is FreeRule => rule.type === 'free';

/** What a free rule plans: sets, nothing else. */
export interface FreePlan {
  sets: number;
  repsMin: null;
  repsMax: null;
  deload: false;
  load: null;
}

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

/** What a weight rule plans: the slot's working weight, or a weight still to be picked. */
export interface WeightPlan {
  sets: number;
  repsMin: number;
  repsMax: number;
  deload: false;
  /** null: no weight yet (first session, or the exercise was replaced) — see pickWeight. */
  load: { prescribedLoad: number; totalLoad: number } | null;
  /** "Подбери вес, с которым сделаешь {targetReps} повторений с запасом 1–2". */
  pickWeight: { targetReps: number } | null;
}

export interface WeightPlanContext {
  /** The athlete's working weight in the slot (on the bar / belt); null when there is none. */
  slotLoad: number | null;
  exercise: ExerciseLoadProfile;
  bodyweight?: number;
}

const at = <T>(list: readonly T[], index: number): T => {
  if (list.length === 0) throw new Error('empty list in progression rule');
  const item = list[((index % list.length) + list.length) % list.length];
  return item as T;
};

/** Reps the load is computed for, given a prescribed range: the rounded-up middle. */
export const loadTargetReps = ([min, max]: RepRange): number => Math.ceil((min + max) / 2);

export function planExercise(
  rule: OneRepMaxRule,
  position: CyclePosition,
  ctx: PlanContext,
): PlannedExercise;
export function planExercise(
  rule: OneRepMaxRule | FreeRule,
  position: CyclePosition,
  ctx: PlanContext,
): PlannedExercise | FreePlan;
/** The plan of one week: sets, reps and load; a free rule gives the sets only. */
export function planExercise(
  rule: OneRepMaxRule | FreeRule,
  position: CyclePosition,
  ctx: PlanContext,
): PlannedExercise | FreePlan {
  if (rule.type === 'free') {
    return { sets: rule.sets, repsMin: null, repsMax: null, deload: false, load: null };
  }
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

/**
 * The plan of a weight rule (task 031): the same every week — the slot's working weight, or, with
 * none, a weight to pick on the first session (SPEC programs 3, "Старт без 1ПМ").
 */
export function planWeight(rule: WeightRule, ctx: WeightPlanContext): WeightPlan {
  const [repsMin, repsMax] =
    rule.type === 'double' ? [rule.repsMin, rule.repsMax] : [rule.reps, rule.reps];
  const body = ctx.exercise.bodyweightLoaded ? (ctx.bodyweight ?? 0) : 0;
  return {
    sets: rule.sets,
    repsMin,
    repsMax,
    deload: false,
    load:
      ctx.slotLoad === null
        ? null
        : { prescribedLoad: ctx.slotLoad, totalLoad: ctx.slotLoad + body },
    pickWeight: ctx.slotLoad === null ? { targetReps: repsMax } : null,
  };
}

function firstRange(rule: RepWaveRule): RepRange {
  for (const w of rule.weeks) if ('reps' in w && w.reps && !('deload' in w)) return w.reps;
  return [5, 5];
}

/** Number of weeks in one block of this rule (null = block length comes from the programme). */
export function weeksPerBlock(rule: ProgressionRule): number | null {
  if (isWeightRule(rule)) return null;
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
}

export const DEFAULT_EVALUATION_SETTINGS: EvaluationSettings = {
  nearMissMaxReps: 2,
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

// The 1RM no longer follows each session ("+2 % when all done, by the sets after a miss"):
// it changes by the programme's progression method — see progression-method.ts and wave-review.ts.

// ---------------------------------------------------------------------------
// The whole macrocycle at once (admin preview of a rule)
// ---------------------------------------------------------------------------

export interface CycleRow extends PlannedExercise, CyclePosition {}

/** Every week of every block planned with the same 1RM — what the rule prescribes over a cycle. */
export function planCycle(
  rule: OneRepMaxRule,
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
function phaseOf(rule: OneRepMaxRule, { block, week }: CyclePosition): CyclePhase {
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
  // A weight rule has no wave: the same week again and again (SPEC programs 5).
  if (isWeightRule(rule)) return [];
  return planCycle(rule, { blocks, weeksPerBlock }, OUTLINE_CONTEXT).map((row) => ({
    phase: phaseOf(rule, row),
    percent: row.load.percent,
  }));
}

/** The part of a programme template the wave needs. */
export interface CycleSource {
  weeksPerBlock: number;
  /** null: an endless programme (one's own, task 037) — no wave. */
  blocks: number | null;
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
  return rule && program.blocks !== null
    ? cycleOutline(rule, program.weeksPerBlock, program.blocks)
    : [];
}
