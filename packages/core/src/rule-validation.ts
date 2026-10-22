/**
 * Validation of progression rules (see progression.ts) — shared by the admin editor, which shows
 * each error at its field, and the API, which refuses to save an invalid rule.
 *
 * Errors are `"<path>:<code>"`, the path relative to the rule (`weeks.1.reps:min_greater_than_max`,
 * `:unknown_type` for the rule itself). parseRuleError splits them.
 */

export const RULE_LIMITS = {
  sets: [1, 20],
  reps: [1, 20],
  /** Share of 1RM for deloads and percentage tables. */
  percent: [0.3, 1],
  /** Calibration multiplier on top of the formula table. */
  intensity: [0.5, 1.2],
} as const satisfies Record<string, readonly [number, number]>;

/** Double and linear rules (task 031): a range up to 30 reps, up to 10 sets. */
export const WEIGHT_RULE_LIMITS = {
  sets: [1, 10],
  reps: [1, 30],
} as const satisfies Record<string, readonly [number, number]>;

export type RuleErrorCode =
  | 'not_an_object'
  | 'unknown_type'
  | 'empty'
  | 'sets_out_of_range'
  | 'reps_out_of_range'
  | 'min_greater_than_max'
  | 'percent_out_of_range'
  | 'intensity_out_of_range';

export function parseRuleError(error: string): { path: string; code: RuleErrorCode } {
  const i = error.lastIndexOf(':');
  return { path: error.slice(0, i), code: error.slice(i + 1) as RuleErrorCode };
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const inRange = (v: unknown, [min, max]: readonly [number, number], integer = false) =>
  typeof v === 'number' &&
  Number.isFinite(v) &&
  v >= min &&
  v <= max &&
  (!integer || Number.isInteger(v));

export function validateRule(rule: unknown): string[] {
  const errors: string[] = [];
  const add = (path: string, code: RuleErrorCode): void => {
    errors.push(`${path}:${code}`);
  };

  if (!isObj(rule)) return [':not_an_object'];

  const sets = (v: unknown, path = 'sets') => {
    if (!inRange(v, RULE_LIMITS.sets, true)) add(path, 'sets_out_of_range');
  };
  const reps = (v: unknown, path: string) => {
    if (!inRange(v, RULE_LIMITS.reps, true)) add(path, 'reps_out_of_range');
  };
  const percent = (v: unknown, path: string) => {
    if (!inRange(v, RULE_LIMITS.percent)) add(path, 'percent_out_of_range');
  };
  const intensity = () => {
    if (rule.intensity !== undefined && !inRange(rule.intensity, RULE_LIMITS.intensity))
      add('intensity', 'intensity_out_of_range');
  };
  const range = (v: unknown, path: string) => {
    if (!Array.isArray(v) || v.length !== 2) {
      add(path, 'reps_out_of_range');
      return;
    }
    const [min, max] = v as unknown[];
    if (!inRange(min, RULE_LIMITS.reps, true) || !inRange(max, RULE_LIMITS.reps, true)) {
      add(path, 'reps_out_of_range');
      return;
    }
    if ((min as number) > (max as number)) add(path, 'min_greater_than_max');
  };
  const list = (v: unknown, path: string, each: (item: unknown, path: string) => void) => {
    if (!Array.isArray(v) || v.length === 0) {
      add(path, 'empty');
      return;
    }
    v.forEach((item, i) => {
      each(item, `${path}.${String(i)}`);
    });
  };

  switch (rule.type) {
    case 'repWave':
      sets(rule.sets);
      intensity();
      list(rule.weeks, 'weeks', (week, path) => {
        if (!isObj(week)) {
          add(path, 'not_an_object');
          return;
        }
        if (week.deload === true) {
          if (week.percent !== undefined) percent(week.percent, `${path}.percent`);
          if (week.reps !== undefined) range(week.reps, `${path}.reps`);
          if (week.sets !== undefined) sets(week.sets, `${path}.sets`);
        } else {
          range(week.reps, `${path}.reps`);
        }
      });
      break;
    case 'blockStep':
      sets(rule.sets);
      intensity();
      list(rule.repsByBlock, 'repsByBlock', reps);
      break;
    case 'straight':
      sets(rule.sets);
      reps(rule.reps, 'reps');
      intensity();
      break;
    case 'percentWeeks':
      sets(rule.sets);
      reps(rule.reps, 'reps');
      list(rule.percents, 'percents', percent);
      break;
    case 'double': {
      if (!inRange(rule.sets, WEIGHT_RULE_LIMITS.sets, true)) add('sets', 'sets_out_of_range');
      const min = inRange(rule.repsMin, WEIGHT_RULE_LIMITS.reps, true);
      const max = inRange(rule.repsMax, WEIGHT_RULE_LIMITS.reps, true);
      if (!min) add('repsMin', 'reps_out_of_range');
      if (!max) add('repsMax', 'reps_out_of_range');
      if (min && max && (rule.repsMin as number) > (rule.repsMax as number))
        add('repsMax', 'min_greater_than_max');
      break;
    }
    case 'linear':
      if (!inRange(rule.sets, WEIGHT_RULE_LIMITS.sets, true)) add('sets', 'sets_out_of_range');
      if (!inRange(rule.reps, WEIGHT_RULE_LIMITS.reps, true)) add('reps', 'reps_out_of_range');
      break;
    default:
      add('type', 'unknown_type');
  }
  return errors;
}
