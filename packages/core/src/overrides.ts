/**
 * The athlete's own version of a programme (task 014, SPEC notebook P1–P3): edits by template
 * slot id plus slots of their own, on top of the author's template. The template itself never
 * changes; an edit to a slot the author has since removed is simply ignored.
 */
import type { FreeRule, ProgressionRule, SlotRule } from './progression';

export interface SlotOverride {
  /** The slot is done with this exercise instead of the template's. */
  exerciseId?: string;
  /** Sets of the slot's rule (every variant). */
  sets?: number;
  /** Not done in this session any more. */
  hidden?: true;
  /** Place in the session (see applyOverrides). */
  position?: number;
}

/** A slot of the athlete's own: an accessory with a free rule, in one session. */
export interface AddedSlot {
  id: string;
  sessionId: string;
  exerciseId: string;
  sets: number;
  position: number;
}

export interface ProgramOverrides {
  slots: Record<string, SlotOverride>;
  added: AddedSlot[];
}

export const emptyOverrides = (): ProgramOverrides => ({ slots: {}, added: [] });

export const OVERRIDE_LIMITS = {
  sets: [1, 10],
} as const satisfies Record<string, readonly [number, number]>;

/** What applyOverrides needs of a template slot; the other fields are kept as they are. */
export interface OverridableSlot {
  id: string;
  exerciseId: string;
  role: 'main' | 'accessory';
  rules: Readonly<Record<string, ProgressionRule>>;
}

export type EffectiveSlot<S extends OverridableSlot> =
  | (S & { source: 'template'; position: number })
  | {
      source: 'added';
      id: string;
      sessionId: string;
      exerciseId: string;
      role: 'accessory';
      rule: FreeRule;
      position: number;
    };

/** The rule an effective slot is planned with in a variant; added slots have one for all. */
export function effectiveRule<S extends OverridableSlot>(
  slot: EffectiveSlot<S>,
  variant: string,
): SlotRule | undefined {
  return slot.source === 'added' ? slot.rule : slot.rules[variant];
}

/**
 * The session as the athlete does it: replaced exercises, changed sets, hidden slots left out,
 * own slots added. Order by position: a template slot's is its override or its place in the
 * template; on a tie an added slot comes first (it was put there), then the template's order.
 */
export function applyOverrides<S extends OverridableSlot>(
  session: { id: string; exercises: readonly S[] },
  overrides: ProgramOverrides,
): EffectiveSlot<S>[] {
  const ordered: { slot: EffectiveSlot<S>; tie: number; index: number }[] = [];
  session.exercises.forEach((slot, index) => {
    const o = overrides.slots[slot.id];
    if (o?.hidden) return;
    const sets = o?.sets;
    const rules =
      sets === undefined
        ? slot.rules
        : Object.fromEntries(Object.entries(slot.rules).map(([v, r]) => [v, { ...r, sets }]));
    ordered.push({
      slot: {
        ...slot,
        exerciseId: o?.exerciseId ?? slot.exerciseId,
        rules,
        source: 'template',
        position: o?.position ?? index,
      },
      tie: 1,
      index,
    });
  });
  overrides.added
    .filter((a) => a.sessionId === session.id)
    .forEach((a, index) => {
      ordered.push({
        slot: {
          source: 'added',
          id: a.id,
          sessionId: a.sessionId,
          exerciseId: a.exerciseId,
          role: 'accessory',
          rule: { type: 'free', sets: a.sets },
          position: a.position,
        },
        tie: 0,
        index,
      });
    });
  return ordered
    .sort((a, b) => a.slot.position - b.slot.position || a.tie - b.tie || a.index - b.index)
    .map((o) => o.slot);
}

export type OverrideErrorCode =
  | 'not_an_object'
  | 'empty'
  | 'duplicate'
  | 'invalid'
  | 'sets_out_of_range'
  | 'position_out_of_range'
  | 'unknown_session';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const intIn = (v: unknown, [min, max]: readonly [number, number]) =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const isPosition = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const filled = (v: unknown) => typeof v === 'string' && v.trim() !== '';

/**
 * Errors as `"<path>:<code>"` like validateRule: `slots.<slotId>.sets:sets_out_of_range`,
 * `added.0.sessionId:unknown_session`. Edits to slots the template no longer has are not errors
 * (applyOverrides ignores them).
 */
export function validateOverrides(
  overrides: unknown,
  template: { sessions: readonly { id: string }[] },
): string[] {
  if (!isObj(overrides) || !isObj(overrides.slots) || !Array.isArray(overrides.added)) {
    return [':not_an_object'];
  }
  const errors: string[] = [];
  for (const [slotId, o] of Object.entries(overrides.slots)) {
    const path = `slots.${slotId}`;
    if (!isObj(o)) {
      errors.push(`${path}:not_an_object`);
      continue;
    }
    if (o.exerciseId !== undefined && !filled(o.exerciseId))
      errors.push(`${path}.exerciseId:empty`);
    if (o.sets !== undefined && !intIn(o.sets, OVERRIDE_LIMITS.sets))
      errors.push(`${path}.sets:sets_out_of_range`);
    if (o.hidden !== undefined && o.hidden !== true) errors.push(`${path}.hidden:invalid`);
    if (o.position !== undefined && !isPosition(o.position))
      errors.push(`${path}.position:position_out_of_range`);
  }
  const sessions = new Set(template.sessions.map((s) => s.id));
  const ids = new Set<unknown>();
  overrides.added.forEach((a: unknown, i) => {
    const path = `added.${String(i)}`;
    if (!isObj(a)) {
      errors.push(`${path}:not_an_object`);
      return;
    }
    if (!filled(a.id)) errors.push(`${path}.id:empty`);
    else if (ids.has(a.id)) errors.push(`${path}.id:duplicate`);
    ids.add(a.id);
    if (typeof a.sessionId !== 'string' || !sessions.has(a.sessionId))
      errors.push(`${path}.sessionId:unknown_session`);
    if (!filled(a.exerciseId)) errors.push(`${path}.exerciseId:empty`);
    if (!intIn(a.sets, OVERRIDE_LIMITS.sets)) errors.push(`${path}.sets:sets_out_of_range`);
    if (!isPosition(a.position)) errors.push(`${path}.position:position_out_of_range`);
  });
  return errors;
}
