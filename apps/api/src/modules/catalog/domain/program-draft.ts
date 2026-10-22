import {
  SLUG_PATTERN,
  parseRuleError,
  validateProgramMeta,
  validateProgression,
  validateRule,
  type Locale,
  type ProgramMeta,
  type ProgramProgression,
} from '@athletic/core';
import type { FieldError, Id } from '../../../shared/kernel/index.js';
import type { ProgramTier, SessionSlot, SetModifiers } from './program.js';
import { checkTranslations } from './translations.js';

/**
 * A whole programme template as the admin editor submits it. Sessions and slots keep their `id`
 * when they already exist: user choices (`user_programs.choices`) and logged workouts point at
 * those ids, so a save updates rows in place instead of recreating them. Order = array order.
 */
export interface ProgramDraft {
  slug: string;
  tier: Exclude<ProgramTier, 'custom'>;
  sport: string;
  variants: string[];
  weeksPerBlock: number;
  blocks: number;
  /** Validated with core's validateProgression; a method per variant (see withProgression). */
  progression: Record<string, unknown>;
  translations: {
    locale: Locale;
    name: string;
    description: string | null;
    fitsIf: string | null;
  }[];
  sessions: DraftSession[];
  /** The catalogue fields (task 033), checked with core's validateProgramMeta. */
  goal: ProgramMeta['goal'];
  level: ProgramMeta['level'];
  daysPerWeek: number[];
  sessionMinutes: number | null;
  equipment: string[];
}

type CatalogFields = 'goal' | 'level' | 'daysPerWeek' | 'sessionMinutes' | 'equipment';

/** What the editor sends: the progression and the catalogue fields may be left out. */
export type ProgramDraftInput = Omit<ProgramDraft, 'progression' | CatalogFields> & {
  progression?: Record<string, unknown>;
} & Partial<Pick<ProgramDraft, CatalogFields>>;

export interface DraftSession {
  id: Id | null;
  key: string;
  translations: { locale: Locale; name: string }[];
  exercises: DraftSlot[];
}

export interface DraftSlot extends Omit<SessionSlot, 'id' | 'position' | 'rules'> {
  id: Id | null;
  /** Validated with core's validateRule; one per programme variant. */
  rules: Record<string, unknown>;
}

/** What the draft is checked against. */
export interface ProgramDraftContext {
  exerciseIds: ReadonlySet<Id>;
  /** Sessions and slots of the programme being edited (empty when creating). */
  sessionIds: ReadonlySet<Id>;
  slotIds: ReadonlySet<Id>;
}

/** The slots as validateProgression sees them: a double variant takes only double slots. */
const slotsOf = (sessions: readonly DraftSession[]) =>
  sessions.flatMap((s, si) =>
    s.exercises.map((e, ei) => ({
      path: `sessions.${String(si)}.exercises.${String(ei)}`,
      rules: e.rules as Record<string, { type: string } | undefined>,
    })),
  );

export const BLOCK_LIMITS = { weeksPerBlock: [1, 12], blocks: [1, 12] } as const;
const SESSION_KEY = /^[A-Za-z0-9-]{1,20}$/;
const TEMPO = /^[0-9X]-[0-9X]-[0-9X]-[0-9X]$/;
const PAUSE_SECONDS = [1, 60] as const;

const intIn = (v: number, [min, max]: readonly [number, number]) =>
  Number.isInteger(v) && v >= min && v <= max;

/** Everything wrong with a draft, by field path (`sessions.1.exercises.0.rules.strength.weeks.0.reps`). */
export function validateProgramDraft(d: ProgramDraft, ctx: ProgramDraftContext): FieldError[] {
  const errors: FieldError[] = [];
  const add = (path: string, code: string) => errors.push({ path, code });

  if (!SLUG_PATTERN.test(d.slug)) add('slug', 'invalid_slug');
  if (d.sport.trim() === '') add('sport', 'required');
  if (d.variants.length === 0) add('variants', 'empty');
  d.variants.forEach((v, i) => {
    if (!SLUG_PATTERN.test(v)) add(`variants.${String(i)}`, 'invalid_slug');
    else if (d.variants.indexOf(v) !== i) add(`variants.${String(i)}`, 'duplicate');
  });
  if (!intIn(d.weeksPerBlock, BLOCK_LIMITS.weeksPerBlock)) add('weeksPerBlock', 'out_of_range');
  if (!intIn(d.blocks, BLOCK_LIMITS.blocks)) add('blocks', 'out_of_range');
  for (const err of validateProgression(d.progression, d.variants, slotsOf(d.sessions))) {
    const { path, code } = parseRuleError(err);
    // A slot whose rule does not fit the method is marked at the slot's rule.
    add(path.startsWith('sessions.') ? path : path ? `progression.${path}` : 'progression', code);
  }
  errors.push(...checkTranslations(d.translations));
  for (const err of validateProgramMeta(d)) {
    const { path, code } = parseRuleError(err);
    add(path, code);
  }

  if (d.sessions.length === 0) add('sessions', 'empty');
  const keys = new Set<string>();
  const slotIds = new Set<Id>();
  d.sessions.forEach((s, si) => {
    const sp = `sessions.${String(si)}`;
    if (s.id !== null && !ctx.sessionIds.has(s.id)) add(sp, 'unknown_session');
    if (!SESSION_KEY.test(s.key)) add(`${sp}.key`, 'invalid_key');
    else if (keys.has(s.key)) add(`${sp}.key`, 'duplicate');
    keys.add(s.key);
    errors.push(...checkTranslations(s.translations, `${sp}.`));
    if (s.exercises.length === 0) add(`${sp}.exercises`, 'empty');

    s.exercises.forEach((e, ei) => {
      const ep = `${sp}.exercises.${String(ei)}`;
      if (e.id !== null) {
        if (!ctx.slotIds.has(e.id)) add(ep, 'unknown_slot');
        else if (slotIds.has(e.id)) add(ep, 'duplicate');
        slotIds.add(e.id);
      }
      if (!ctx.exerciseIds.has(e.exerciseId)) add(`${ep}.exerciseId`, 'unknown_exercise');
      if (e.alternativeIds.some((a) => !ctx.exerciseIds.has(a)))
        add(`${ep}.alternativeIds`, 'unknown_exercise');
      else if (
        e.alternativeIds.includes(e.exerciseId) ||
        new Set(e.alternativeIds).size !== e.alternativeIds.length
      )
        add(`${ep}.alternativeIds`, 'duplicate');
      if (e.groupId !== null && !SESSION_KEY.test(e.groupId)) add(`${ep}.groupId`, 'invalid_key');
      errors.push(...checkModifiers(e.modifiers, `${ep}.modifiers`));

      for (const variant of d.variants) {
        const rule = e.rules[variant];
        if (rule === undefined) {
          add(`${ep}.rules.${variant}`, 'required');
          continue;
        }
        for (const err of validateRule(rule)) {
          const { path, code } = parseRuleError(err);
          add(path ? `${ep}.rules.${variant}.${path}` : `${ep}.rules.${variant}`, code);
        }
      }
      for (const key of Object.keys(e.rules)) {
        if (!d.variants.includes(key)) add(`${ep}.rules.${key}`, 'unknown_variant');
      }
    });
  });
  return errors;
}

/**
 * The draft's progression, or — when the editor did not send one — the current methods for the
 * variants that stay and 'none' for new ones; methods of removed variants are dropped.
 */
export function withProgression(
  draft: ProgramDraftInput,
  current: ProgramProgression | null,
): Omit<ProgramDraft, CatalogFields> {
  if (draft.progression !== undefined) return { ...draft, progression: draft.progression };
  const progression = Object.fromEntries(
    draft.variants.map((v) => [v, current?.[v] ?? { type: 'none' }]),
  );
  return { ...draft, progression };
}

/**
 * The whole draft: the progression as withProgression has it, and each catalogue field left out
 * as it is now (empty for a new programme), so an older editor does not wipe them.
 */
export function completeDraft(
  draft: ProgramDraftInput,
  current: (Pick<ProgramDraft, CatalogFields> & { progression: ProgramProgression }) | null,
): ProgramDraft {
  return {
    ...withProgression(draft, current?.progression ?? null),
    goal: draft.goal !== undefined ? draft.goal : (current?.goal ?? null),
    level: draft.level !== undefined ? draft.level : (current?.level ?? null),
    daysPerWeek: draft.daysPerWeek ?? current?.daysPerWeek ?? [],
    sessionMinutes:
      draft.sessionMinutes !== undefined ? draft.sessionMinutes : (current?.sessionMinutes ?? null),
    equipment: draft.equipment ?? current?.equipment ?? [],
  };
}

function checkModifiers(m: SetModifiers | null, path: string): FieldError[] {
  const errors: FieldError[] = [];
  if (m?.pause && !intIn(m.pause.seconds, PAUSE_SECONDS))
    errors.push({ path: `${path}.pause.seconds`, code: 'out_of_range' });
  if (m?.tempo !== undefined && !TEMPO.test(m.tempo))
    errors.push({ path: `${path}.tempo`, code: 'invalid_tempo' });
  return errors;
}

/** How a programme is in use — it can't be deleted while anyone runs or ran it. */
export interface ProgramUsage {
  /** Users running it now. */
  activeUsers: number;
  /** Users who ever started it (history points at the template). */
  users: number;
}
