import { EQUIPMENT, MUSCLES, type Locale } from '@athletic/core';
import type { FieldError, Id } from '../../../shared/kernel/index.js';
import type { Exercise, ExerciseDraft } from './exercise.js';

/**
 * An athlete's own exercise (task 028, SPEC exercise-catalog 8): made in ten seconds from an
 * empty search — a name, one primary muscle, the rest optional. Seen only by its author.
 */
export interface OwnExerciseInput {
  name: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: string[];
  bodyweightLoaded: boolean;
}

const NAME_MAX = 120;

export function validateOwnExercise(input: OwnExerciseInput): FieldError[] {
  const errors: FieldError[] = [];
  const name = input.name.trim();
  if (!name) errors.push({ path: 'name', code: 'required' });
  else if (name.length > NAME_MAX) errors.push({ path: 'name', code: 'too_long' });
  if (!input.primaryMuscle) errors.push({ path: 'primaryMuscle', code: 'required' });
  else if (!(MUSCLES as readonly string[]).includes(input.primaryMuscle))
    errors.push({ path: 'primaryMuscle', code: 'unknown_value' });
  if (input.secondaryMuscles.some((m) => !(MUSCLES as readonly string[]).includes(m)))
    errors.push({ path: 'secondaryMuscles', code: 'unknown_value' });
  if (input.equipment.some((e) => !(EQUIPMENT as readonly string[]).includes(e)))
    errors.push({ path: 'equipment', code: 'unknown_value' });
  return errors;
}

/**
 * The draft to store: the name in the author's language (they wrote it, so it is read through),
 * the rest as a plain strength exercise. `base` keeps what the input does not say.
 */
export function ownDraft(
  input: OwnExerciseInput,
  locale: Locale,
  slug: string,
  base: Exercise | null = null,
): ExerciseDraft {
  const others = (base?.translations ?? []).filter((t) => t.locale !== locale);
  const mine = base?.translations.find((t) => t.locale === locale);
  return {
    slug,
    equipment: [...new Set(input.equipment)],
    primaryMuscles: [input.primaryMuscle],
    secondaryMuscles: [...new Set(input.secondaryMuscles)].filter((m) => m !== input.primaryMuscle),
    movements: base?.movements ?? [],
    bodyweightLoaded: input.bodyweightLoaded,
    repTolerance: base?.repTolerance ?? 1,
    category: base?.category ?? 'strength',
    level: base?.level ?? null,
    mechanic: base?.mechanic ?? null,
    force: base?.force ?? null,
    images: base?.images ?? [],
    hidden: base?.hidden ?? false,
    translations: [
      ...others,
      {
        locale,
        name: input.name.trim(),
        technique: mine?.technique ?? null,
        aliases: mine?.aliases ?? [],
        status: 'reviewed',
      },
    ],
  };
}

/** A user-made exercise as the admin sees it (task 028): who made it, how much it is used. */
export interface UserExercise {
  exercise: Exercise;
  owner: { id: Id; email: string; displayName: string };
  /** Workouts of the author with it. */
  workouts: number;
}
