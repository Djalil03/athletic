import {
  DEFAULT_PROGRESSION_SETTINGS,
  LOCALES,
  parseRuleError,
  selectReviewedSlots,
  validateProgramMeta,
  validateProgression,
  validateRule,
  type Equipment,
  type ProgramGoal,
  type ProgramLevel,
  type ProgramProgression,
  type ProgressionMethod,
  type ProgressionRule,
} from '@athletic/core';
import type { AdminProgramDto, ProgramInputDto } from '@/shared/api';
import { emptyText, textOf, type FieldErrors, type LocalizedText } from '@/shared/lib';

/**
 * A programme template as an editor holds it. Sessions and slots keep their server `id` (user
 * choices and workouts point at them) and get a local `uid` for React keys and drag-and-drop.
 * Error paths are the API's: `sessions.1.exercises.0.rules.strength.weeks.0.reps`.
 */

export type RuleType = ProgressionRule['type'];
export const RULE_TYPES: RuleType[] = [
  'repWave',
  'blockStep',
  'straight',
  'percentWeeks',
  'double',
  'linear',
];

export type ProgressionType = ProgressionMethod['type'];
export const PROGRESSION_TYPES: ProgressionType[] = ['waveReview', 'none', 'double', 'linear'];
/** A method of each type; the wave review starts with core's default steps (a fresh copy). */
export const defaultMethod = (type: ProgressionType): ProgressionMethod =>
  type === 'waveReview'
    ? { type, increments: [...DEFAULT_PROGRESSION_SETTINGS.increments] }
    : { type };

export interface SlotForm {
  uid: string;
  id: string | null;
  exerciseId: string;
  role: 'main' | 'accessory';
  alternativeIds: string[];
  /** '' = not in a superset. */
  groupId: string;
  pause: { seconds: number; at: string } | null;
  /** '' = no tempo. */
  tempo: string;
  /** One rule per programme variant. */
  rules: Record<string, ProgressionRule>;
}

export interface SessionForm {
  uid: string;
  id: string | null;
  key: string;
  name: LocalizedText;
  exercises: SlotForm[];
}

export interface ProgramForm {
  slug: string;
  tier: 'author' | 'base';
  sport: string;
  variants: string[];
  /** How the 1RM grows, per variant: a method for each of `variants`. */
  progression: ProgramProgression;
  weeksPerBlock: number;
  blocks: number;
  name: LocalizedText;
  description: LocalizedText;
  sessions: SessionForm[];
  /** The catalogue card and the pick (task 033); publishing needs goal, level and days. */
  goal: ProgramGoal | null;
  level: ProgramLevel | null;
  daysPerWeek: number[];
  sessionMinutes: number | null;
  equipment: Equipment[];
  fitsIf: LocalizedText;
}

let next = 0;
const uid = () => `local-${String(++next)}`;

/** A sensible starting rule of each type (the seed's shapes). */
export function defaultRule(type: RuleType): ProgressionRule {
  switch (type) {
    case 'repWave':
      return {
        type,
        sets: 3,
        weeks: [
          { reps: [6, 8] },
          { reps: [4, 5] },
          { reps: [2, 3] },
          { deload: true, percent: 0.6 },
        ],
      };
    case 'blockStep':
      return { type, sets: 5, repsByBlock: [10, 9, 8] };
    case 'straight':
      return { type, sets: 3, reps: 8 };
    case 'percentWeeks':
      return { type, sets: 5, reps: 3, percents: [0.7, 0.75, 0.8, 0.6] };
    case 'double':
      return { type, sets: 3, repsMin: 8, repsMax: 12 };
    case 'linear':
      return { type, sets: 5, reps: 5 };
  }
}

export const newSlot = (variants: string[], exerciseId: string): SlotForm => ({
  uid: uid(),
  id: null,
  exerciseId,
  role: 'main',
  alternativeIds: [],
  groupId: '',
  pause: null,
  tempo: '',
  rules: Object.fromEntries(variants.map((v) => [v, defaultRule('straight')])),
});

export const newSession = (key: string): SessionForm => ({
  uid: uid(),
  id: null,
  key,
  name: emptyText(),
  exercises: [],
});

export const emptyProgram = (): ProgramForm => ({
  slug: '',
  tier: 'author',
  sport: '',
  variants: ['strength'],
  progression: { strength: { type: 'none' } },
  weeksPerBlock: 4,
  blocks: 3,
  name: emptyText(),
  description: emptyText(),
  sessions: [newSession('A')],
  goal: null,
  level: null,
  daysPerWeek: [],
  sessionMinutes: null,
  equipment: [],
  fitsIf: emptyText(),
});

export const programFormOf = (p: AdminProgramDto): ProgramForm => ({
  slug: p.slug,
  tier: p.tier,
  sport: p.sport,
  variants: p.variants,
  progression: p.progression as ProgramProgression,
  weeksPerBlock: p.weeksPerBlock,
  blocks: p.blocks,
  name: textOf(p.translations, 'name'),
  description: textOf(p.translations, 'description'),
  goal: p.goal ?? null,
  level: p.level ?? null,
  daysPerWeek: p.daysPerWeek,
  sessionMinutes: p.sessionMinutes ?? null,
  equipment: p.equipment as Equipment[],
  fitsIf: textOf(p.translations, 'fitsIf'),
  sessions: p.sessions.map((s) => ({
    uid: uid(),
    id: s.id,
    key: s.key,
    name: textOf(s.translations, 'name'),
    exercises: s.exercises.map((e) => ({
      uid: uid(),
      id: e.id,
      exerciseId: e.exerciseId,
      role: e.role,
      alternativeIds: e.alternativeIds,
      groupId: e.groupId ?? '',
      pause: e.modifiers?.pause
        ? { seconds: e.modifiers.pause.seconds, at: e.modifiers.pause.at ?? '' }
        : null,
      tempo: e.modifiers?.tempo ?? '',
      rules: e.rules as Record<string, ProgressionRule>,
    })),
  })),
});

export const programInputOf = (f: ProgramForm): ProgramInputDto => ({
  slug: f.slug.trim(),
  tier: f.tier,
  sport: f.sport.trim(),
  variants: f.variants,
  // Always sent, one per variant: the server keeps no method the editor did not show.
  progression: progressionOf(f),
  weeksPerBlock: f.weeksPerBlock,
  blocks: f.blocks,
  translations: LOCALES.map((locale) => ({
    locale,
    name: f.name[locale],
    description: f.description[locale] || null,
    fitsIf: f.fitsIf[locale] || null,
  })),
  goal: f.goal,
  level: f.level,
  daysPerWeek: f.daysPerWeek,
  sessionMinutes: f.sessionMinutes,
  equipment: f.equipment,
  sessions: f.sessions.map((s) => ({
    id: s.id,
    key: s.key.trim(),
    translations: LOCALES.map((locale) => ({ locale, name: s.name[locale] })),
    exercises: s.exercises.map((e) => {
      const pause = e.pause && { seconds: e.pause.seconds, ...(e.pause.at && { at: e.pause.at }) };
      const tempo = e.tempo.trim();
      return {
        id: e.id,
        exerciseId: e.exerciseId,
        role: e.role,
        alternativeIds: e.alternativeIds,
        groupId: e.groupId.trim() || null,
        // Only the programme's variants: a removed variant's rule is dropped.
        rules: Object.fromEntries(f.variants.map((v) => [v, e.rules[v]])),
        modifiers: pause || tempo ? { ...(pause && { pause }), ...(tempo && { tempo }) } : null,
      };
    }),
  })),
});

/** A method for every variant (none where the form has none): what is sent and checked. */
const progressionOf = (f: ProgramForm): ProgramProgression =>
  Object.fromEntries(f.variants.map((v) => [v, f.progression[v] ?? defaultMethod('none')]));

/**
 * What can be checked before sending: rules and the progression (core's validateRule and
 * validateProgression — the checks the API runs), required names and keys. The API checks the
 * rest (unique slug, existing exercises, …).
 */
export function validateProgramForm(f: ProgramForm): FieldErrors {
  const errors: FieldErrors = {};
  const add = (path: string, code: string) => {
    errors[path] ??= code;
  };
  if (!f.name.ru.trim()) add('name.ru', 'required');
  if (f.variants.length === 0) add('variants', 'empty');
  if (f.sessions.length === 0) add('sessions', 'empty');
  for (const err of validateProgramMeta(f)) {
    const { path, code } = parseRuleError(err);
    add(path, code);
  }
  f.sessions.forEach((s, si) => {
    const sp = `sessions.${String(si)}`;
    if (!s.key.trim()) add(`${sp}.key`, 'invalid_key');
    if (!s.name.ru.trim()) add(`${sp}.name.ru`, 'required');
    if (s.exercises.length === 0) add(`${sp}.exercises`, 'empty');
    s.exercises.forEach((e, ei) => {
      const ep = `${sp}.exercises.${String(ei)}`;
      if (!e.exerciseId) add(`${ep}.exerciseId`, 'unknown_exercise');
      for (const variant of f.variants) {
        const rule = e.rules[variant] as ProgressionRule | undefined;
        if (!rule) {
          add(`${ep}.rules.${variant}`, 'required');
          continue;
        }
        for (const err of validateRule(rule)) {
          const { path, code } = parseRuleError(err);
          add(path ? `${ep}.rules.${variant}.${path}` : `${ep}.rules.${variant}`, code);
        }
      }
    });
  });
  // The same check the API runs on what is sent (`progression.strength.increments.1`).
  const slots = f.sessions.flatMap((s, si) =>
    s.exercises.map((e, ei) => ({
      path: `sessions.${String(si)}.exercises.${String(ei)}`,
      rules: e.rules,
    })),
  );
  for (const err of validateProgression(progressionOf(f), f.variants, slots)) {
    const { path, code } = parseRuleError(err);
    // A slot whose rule does not fit the method is marked at the slot's rule.
    add(path.startsWith('sessions.') ? path : path ? `progression.${path}` : 'progression', code);
  }
  return errors;
}

/**
 * The slots the wave review of `variant` will cover (their `uid`s): core's selectReviewedSlots,
 * the same choice the API makes. Empty when the variant has no wave review.
 */
export function reviewedSlotUids(f: ProgramForm, variant: string): Set<string> {
  if (f.progression[variant]?.type !== 'waveReview') return new Set();
  const slots = selectReviewedSlots(
    f.sessions.map((s) => s.exercises),
    {
      isMain: (e) => e.role === 'main',
      // What programInputOf sends as modifiers.
      hasModifiers: (e) => e.pause !== null || e.tempo.trim() !== '',
      hasRule: (e) => variant in e.rules,
      exercise: (e) => e.exerciseId,
    },
  );
  return new Set(slots.map((e) => e.uid));
}

/** Errors under a path prefix, with the prefix cut off (`sessions.0.` → `key`, …). */
export function errorsUnder(errors: FieldErrors, prefix: string): FieldErrors {
  const out: FieldErrors = {};
  for (const [path, code] of Object.entries(errors)) {
    if (path === prefix) out[''] = code;
    else if (path.startsWith(`${prefix}.`)) out[path.slice(prefix.length + 1)] = code;
  }
  return out;
}

/**
 * The programme's variants change: each new variant says which old one its rules come from
 * (`from`; null = copy the first variant's). Renaming keeps a rule and the progression method,
 * removing drops them; a new variant starts without increments (`none`). Two variants with one
 * name would share a key and lose one's rules and method, so such a change is not applied.
 */
export function withVariants(
  f: ProgramForm,
  next: { name: string; from: string | null }[],
): ProgramForm {
  if (new Set(next.map((v) => v.name)).size < next.length) return f;
  const remap = (rules: Record<string, ProgressionRule>) =>
    Object.fromEntries(
      next.map(({ name, from }) => [
        name,
        (from !== null ? rules[from] : undefined) ??
          rules[f.variants[0] ?? ''] ??
          defaultRule('straight'),
      ]),
    );
  return {
    ...f,
    variants: next.map((v) => v.name),
    progression: Object.fromEntries(
      next.map(({ name, from }) => [
        name,
        (from !== null ? f.progression[from] : undefined) ?? defaultMethod('none'),
      ]),
    ),
    sessions: f.sessions.map((s) => ({
      ...s,
      exercises: s.exercises.map((e) => ({ ...e, rules: remap(e.rules) })),
    })),
  };
}
