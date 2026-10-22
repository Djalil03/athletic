/**
 * Progression methods: how a lift's 1RM changes between sessions and blocks. A property of a
 * programme variant (task 008, SPEC progression-wave-review), not one rule for the whole app.
 */

/**
 * - `waveReview` ("Итог волны"): the 1RM stays the same inside a block; after its last session
 *   the app recommends +increment, the athlete confirms.
 * - `none`: the 1RM only changes when there was none (the first session sets it).
 * - `double` / `linear` (task 031): no 1RM at all — the athlete's working weight per slot moves
 *   by the double / linear rules of its slots (weight-progression.ts).
 */
export type ProgressionMethod =
  | {
      type: 'waveReview';
      /** kg, ascending, multiples of 1,25 — e.g. [2.5, 5]. */
      increments: number[];
    }
  | { type: 'none' }
  | { type: 'double' }
  | { type: 'linear' };

export type ProgressionMethodType = ProgressionMethod['type'];
export const PROGRESSION_METHOD_TYPES = [
  'waveReview',
  'none',
  'double',
  'linear',
] as const satisfies readonly ProgressionMethodType[];

/** The rule a slot of a variant may have under its method; free (an own slot) goes everywhere. */
const RULE_FOR_METHOD: Record<ProgressionMethodType, (type: string) => boolean> = {
  waveReview: (t) => t !== 'double' && t !== 'linear',
  none: (t) => t !== 'double' && t !== 'linear',
  double: (t) => t === 'double' || t === 'free',
  linear: (t) => t === 'linear' || t === 'free',
};

/** A slot as validateProgression sees it: where it is (for the error) and its rules by variant. */
export interface ProgressionSlot {
  /** e.g. `sessions.1.exercises.0`. */
  path: string;
  rules: Readonly<Record<string, { type: string } | undefined>>;
}

/** A method per variant of the programme, e.g. `{ strength: waveReview, volume: none }`. */
export type ProgramProgression = Record<string, ProgressionMethod>;

/** Plate step the increments must fit (the same as DEFAULT_LOAD_SETTINGS.roundTo). */
export const INCREMENT_STEP = 1.25;

/** What a variant switched to the wave review starts with (SPEC: +2,5 or +5 kg). */
export const DEFAULT_PROGRESSION_SETTINGS: { readonly increments: readonly number[] } = {
  increments: [2.5, 5],
};

/** How selectReviewedSlots reads a slot, whatever its shape (API template, editor form). */
export interface ReviewSlotAccess<S> {
  isMain: (slot: S) => boolean;
  /** A pause or a tempo: such sets never change the 1RM, so the slot is not reviewed. */
  hasModifiers: (slot: S) => boolean;
  /** The slot has a rule for the variant being reviewed. */
  hasRule: (slot: S) => boolean;
  /** The exercise done in the slot: one review per exercise. */
  exercise: (slot: S) => string;
}

/**
 * The slots a wave review covers, sessions in order: main, without modifiers, with a rule for
 * the variant, and only the first slot of each exercise. The API reviews these; the editor marks
 * them in the cycle preview.
 */
export function selectReviewedSlots<S>(
  sessions: readonly (readonly S[])[],
  access: ReviewSlotAccess<S>,
): S[] {
  const seen = new Set<string>();
  const slots: S[] = [];
  for (const session of sessions) {
    for (const slot of session) {
      if (!access.isMain(slot) || access.hasModifiers(slot) || !access.hasRule(slot)) continue;
      const exercise = access.exercise(slot);
      if (seen.has(exercise)) continue;
      seen.add(exercise);
      slots.push(slot);
    }
  }
  return slots;
}

export type ProgressionErrorCode =
  | 'not_an_object'
  | 'missing_method'
  | 'unknown_variant'
  | 'unknown_type'
  | 'empty'
  | 'not_ascending'
  | 'not_positive'
  | 'not_a_multiple'
  | 'rule_mismatch';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isMultiple = (v: number, step: number) => Math.abs(v / step - Math.round(v / step)) < 1e-9;

/**
 * Errors as `"<path>:<code>"` like validateRule, the path from the progression object:
 * `strength:missing_method`, `extra:unknown_variant`, `strength.increments.1:not_a_multiple`.
 * Every variant needs a method and there are no others.
 */
export function validateProgression(
  progression: unknown,
  variants: readonly string[],
  /**
   * With the slots: a double variant takes double slots only, a linear one linear ones, and the
   * 1RM methods none of them (`<slot path>.rules.<variant>:rule_mismatch`, task 031).
   */
  slots: readonly ProgressionSlot[] = [],
): string[] {
  if (!isObj(progression)) return [':not_an_object'];
  const errors: string[] = [];
  for (const slot of slots) {
    for (const [variant, rule] of Object.entries(slot.rules)) {
      const method = progression[variant];
      if (!rule || !isObj(method)) continue;
      const fits = RULE_FOR_METHOD[method.type as ProgressionMethodType] as
        ((type: string) => boolean) | undefined;
      if (fits && !fits(rule.type)) errors.push(`${slot.path}.rules.${variant}:rule_mismatch`);
    }
  }
  for (const v of variants) {
    if (!(v in progression)) errors.push(`${v}:missing_method`);
  }
  for (const [variant, method] of Object.entries(progression)) {
    if (!variants.includes(variant)) {
      errors.push(`${variant}:unknown_variant`);
      continue;
    }
    if (!isObj(method) || !(PROGRESSION_METHOD_TYPES as readonly unknown[]).includes(method.type)) {
      errors.push(`${variant}:unknown_type`);
      continue;
    }
    if (method.type !== 'waveReview') continue;
    const inc = method.increments;
    const path = `${variant}.increments`;
    if (!Array.isArray(inc) || inc.length === 0) {
      errors.push(`${path}:empty`);
      continue;
    }
    inc.forEach((v: unknown, i) => {
      if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) {
        errors.push(`${path}.${String(i)}:not_positive`);
      } else if (!isMultiple(v, INCREMENT_STEP)) {
        errors.push(`${path}.${String(i)}:not_a_multiple`);
      }
    });
    const numbers = inc.filter((v): v is number => typeof v === 'number');
    if (numbers.some((v, i) => i > 0 && v <= (numbers[i - 1] ?? -Infinity))) {
      errors.push(`${path}:not_ascending`);
    }
  }
  return errors;
}
