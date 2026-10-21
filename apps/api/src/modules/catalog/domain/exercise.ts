import {
  type Locale,
  EQUIPMENT,
  MOVEMENTS,
  MUSCLES,
  REP_TOLERANCE_RANGE,
  SLUG_PATTERN,
} from '@athletic/core';
import type { FieldError, Id } from '../../../shared/kernel/index.js';
import { checkTranslations } from './translations.js';

export interface ExerciseTranslation {
  locale: Locale;
  name: string;
  technique: string | null;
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
  translations: ExerciseTranslation[];
}

export interface ExerciseFilter {
  /** Primary or secondary muscle. */
  muscle?: string;
  movement?: string;
  equipment?: string;
  /** Part of the name in the user's language or in Russian (the search of the notebook). */
  query?: string;
}

/** An exercise as the admin submits it (the slug is fixed after creation). */
export type ExerciseDraft = Omit<Exercise, 'id'>;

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
