import type {
  Equipment,
  ExerciseCategory,
  ExerciseLevel,
  Force,
  Mechanic,
  Movement,
  Muscle,
} from '@athletic/core';
import { LOCALES } from '@athletic/core';
import type { AdminExerciseDto, CreateExerciseDto, ExerciseInputDto } from '@/shared/api';
import { emptyText, textOf, type LocalizedText } from '@/shared/lib';

/** An exercise as the admin form edits it: every text in every language. */
export interface ExerciseForm {
  slug: string;
  name: LocalizedText;
  technique: LocalizedText;
  primaryMuscles: Muscle[];
  secondaryMuscles: Muscle[];
  movements: Movement[];
  equipment: Equipment[];
  bodyweightLoaded: boolean;
  repTolerance: number;
  category: ExerciseCategory;
  level: ExerciseLevel | null;
  mechanic: Mechanic | null;
  force: Force | null;
  /** Out of the search instead of deleted (task 023). */
  hidden: boolean;
}

export const emptyExercise = (): ExerciseForm => ({
  slug: '',
  name: emptyText(),
  technique: emptyText(),
  primaryMuscles: [],
  secondaryMuscles: [],
  movements: [],
  equipment: [],
  bodyweightLoaded: false,
  repTolerance: 1,
  category: 'strength',
  level: null,
  mechanic: null,
  force: null,
  hidden: false,
});

export const exerciseFormOf = (e: AdminExerciseDto): ExerciseForm => ({
  slug: e.slug,
  name: textOf(e.translations, 'name'),
  technique: textOf(e.translations, 'technique'),
  primaryMuscles: e.primaryMuscles,
  secondaryMuscles: e.secondaryMuscles,
  movements: e.movements,
  equipment: e.equipment,
  bodyweightLoaded: e.bodyweightLoaded,
  repTolerance: e.repTolerance,
  category: e.category,
  level: e.level ?? null,
  mechanic: e.mechanic ?? null,
  force: e.force ?? null,
  hidden: e.hidden,
});

/**
 * PUT body. Languages left blank are sent too; the server drops them (= no translation). Images,
 * aliases and the translation status are not sent: the server keeps them as they are.
 */
export const exerciseInputOf = (f: ExerciseForm): ExerciseInputDto => ({
  primaryMuscles: f.primaryMuscles,
  secondaryMuscles: f.secondaryMuscles,
  movements: f.movements,
  equipment: f.equipment,
  bodyweightLoaded: f.bodyweightLoaded,
  repTolerance: f.repTolerance,
  category: f.category,
  level: f.level,
  mechanic: f.mechanic,
  force: f.force,
  hidden: f.hidden,
  translations: LOCALES.map((locale) => ({
    locale,
    name: f.name[locale],
    technique: f.technique[locale] || null,
  })),
});

export const createExerciseInputOf = (f: ExerciseForm): CreateExerciseDto => ({
  slug: f.slug.trim(),
  ...exerciseInputOf(f),
});
