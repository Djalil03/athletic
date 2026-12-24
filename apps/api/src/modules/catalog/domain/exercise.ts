import {
  type ExerciseCategory,
  type ExerciseLevel,
  type ExerciseSource,
  type Force,
  type Locale,
  type Mechanic,
  type TranslationStatus,
  EQUIPMENT,
  EXERCISE_CATEGORIES,
  EXERCISE_LEVELS,
  FORCES,
  MECHANICS,
  MOVEMENTS,
  MUSCLES,
  REP_TOLERANCE_RANGE,
  SLUG_PATTERN,
  TRANSLATION_STATUSES,
} from '@athletic/core';
import type { FieldError, Id } from '../../../shared/kernel/index.js';
import { checkTranslations } from './translations.js';

export interface ExerciseTranslation {
  locale: Locale;
  name: string;
  technique: string | null;
  /** What the gym calls it: "молотки", "французский жим". */
  aliases: string[];
  /** A machine draft until read through (SPEC exercise-catalog I4). */
  status: TranslationStatus;
}

/** A movement from the catalogue, with names in every language it has. */
export interface Exercise {
  id: Id;
  slug: string;
  equipment: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
  /** Movement tags — needed for armwrestling (pronation, supination, side pressure, …). */
  movements: string[];
  /** Weighted body-weight lift: 1RM and load include body weight, only the added part is shown. */
  bodyweightLoaded: boolean;
  /** Multiplier on % of 1RM for multi-rep work (pull-ups < dips < presses). */
  repTolerance: number;
  category: ExerciseCategory;
  level: ExerciseLevel | null;
  mechanic: Mechanic | null;
  force: Force | null;
  /** Paths under /media, usually the start and the end of the movement. */
  images: string[];
  source: ExerciseSource;
  /** Id in the imported set (free-exercise-db). */
  sourceRef: string | null;
  /** Out of the search, kept for the history that points at it. */
  hidden: boolean;
  /** An athlete's own exercise (task 028); null = the shared catalogue. */
  ownerId: Id | null;
  /** One of the 100 most used: read through first (task 029, set by the import). */
  reviewPriority: boolean;
  translations: ExerciseTranslation[];
  /** When it last changed: the admin's form is checked against it (task 063). */
  updatedAt?: Date;
}

/** An exercise as the admin submits it (the slug is fixed after creation; the origin is not edited). */
export type ExerciseDraft = Omit<
  Exercise,
  'id' | 'source' | 'sourceRef' | 'ownerId' | 'reviewPriority' | 'updatedAt'
>;

/** A quick edit of one language (task 029): what is sent changes. */
export interface TranslationPatch {
  name?: string;
  aliases?: string[];
  technique?: string | null;
  status?: TranslationStatus;
}

export function validateTranslationPatch(p: TranslationPatch): FieldError[] {
  const errors: FieldError[] = [];
  if (p.name !== undefined && !p.name.trim()) errors.push({ path: 'name', code: 'required' });
  if (p.name !== undefined && p.name.trim().length > 120)
    errors.push({ path: 'name', code: 'too_long' });
  if (
    p.aliases !== undefined &&
    (p.aliases.length > ALIASES_MAX ||
      p.aliases.some((a) => a.trim() === '' || a.length > ALIAS_LENGTH_MAX))
  )
    errors.push({ path: 'aliases', code: 'invalid_value' });
  if (p.status !== undefined && !(TRANSLATION_STATUSES as readonly string[]).includes(p.status))
    errors.push({ path: 'status', code: 'unknown_value' });
  return errors;
}

/** Where images live under /media: exercises/<slug>/<n>.webp (task 024). */
export const IMAGE_PATH = /^exercises\/[a-z0-9]+(?:-[a-z0-9]+)*\/\d+\.webp$/;
const ALIASES_MAX = 20;
const ALIAS_LENGTH_MAX = 80;

/** Everything wrong with a draft, by field; empty when it can be saved. */
export function validateExerciseDraft(d: ExerciseDraft): FieldError[] {
  const errors: FieldError[] = [];
  if (!SLUG_PATTERN.test(d.slug)) errors.push({ path: 'slug', code: 'invalid_slug' });
  errors.push(...checkTranslations(d.translations));

  const vocab = (field: keyof ExerciseDraft, values: string[], allowed: readonly string[]) => {
    if (values.some((v) => !allowed.includes(v)))
      errors.push({ path: field, code: 'unknown_value' });
  };
  vocab('primaryMuscles', d.primaryMuscles, MUSCLES);
  vocab('secondaryMuscles', d.secondaryMuscles, MUSCLES);
  vocab('movements', d.movements, MOVEMENTS);
  vocab('equipment', d.equipment, EQUIPMENT);
  const one = (field: keyof ExerciseDraft, value: string | null, allowed: readonly string[]) => {
    if (value !== null && !allowed.includes(value))
      errors.push({ path: field, code: 'unknown_value' });
  };
  one('category', d.category, EXERCISE_CATEGORIES);
  one('level', d.level, EXERCISE_LEVELS);
  one('mechanic', d.mechanic, MECHANICS);
  one('force', d.force, FORCES);
  if (d.images.length > 10 || d.images.some((p) => !IMAGE_PATH.test(p)))
    errors.push({ path: 'images', code: 'invalid_value' });
  for (const t of d.translations) {
    if (!(TRANSLATION_STATUSES as readonly string[]).includes(t.status))
      errors.push({ path: `status.${t.locale}`, code: 'unknown_value' });
    if (
      t.aliases.length > ALIASES_MAX ||
      t.aliases.some((a) => a.trim() === '' || a.length > ALIAS_LENGTH_MAX)
    )
      errors.push({ path: `aliases.${t.locale}`, code: 'invalid_value' });
  }

  const [min, max] = REP_TOLERANCE_RANGE;
  if (!(d.repTolerance >= min && d.repTolerance <= max))
    errors.push({ path: 'repTolerance', code: 'out_of_range' });
  return errors;
}

/** Where an exercise is used — it can't be deleted while it is. */
export interface ExerciseUsage {
  programs: { id: Id; slug: string; name: string }[];
  /** Logged sets of this exercise. */
  loggedSets: number;
}

/** The new catalogue fields (task 023) are optional in the admin API: older forms do not send them. */
export type ExerciseInput = Omit<
  ExerciseDraft,
  'category' | 'level' | 'mechanic' | 'force' | 'images' | 'hidden' | 'translations'
> &
  Partial<
    Pick<ExerciseDraft, 'category' | 'level' | 'mechanic' | 'force' | 'images' | 'hidden'>
  > & {
    translations: (Omit<ExerciseTranslation, 'aliases' | 'status'> &
      Partial<Pick<ExerciseTranslation, 'aliases' | 'status'>>)[];
  };

/**
 * The draft to save: what the input leaves out stays as it is (`base`, the exercise being replaced)
 * or takes the default of a new one. Aliases are trimmed, without blanks and repeats.
 */
export function draftOf(input: ExerciseInput, slug: string, base: Exercise | null): ExerciseDraft {
  const before = (locale: Locale) => base?.translations.find((t) => t.locale === locale);
  return {
    ...input,
    slug,
    category: input.category ?? base?.category ?? 'strength',
    level: input.level !== undefined ? input.level : (base?.level ?? null),
    mechanic: input.mechanic !== undefined ? input.mechanic : (base?.mechanic ?? null),
    force: input.force !== undefined ? input.force : (base?.force ?? null),
    images: input.images ?? base?.images ?? [],
    hidden: input.hidden ?? base?.hidden ?? false,
    translations: input.translations.map((t) => ({
      ...t,
      aliases: [
        ...new Set((t.aliases ?? before(t.locale)?.aliases ?? []).map((a) => a.trim())),
      ].filter(Boolean),
      status: t.status ?? before(t.locale)?.status ?? 'reviewed',
    })),
  };
}
