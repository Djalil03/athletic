import type { Equipment, Movement, Muscle } from '@athletic/core';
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
});

/** PUT body. Languages left blank are sent too; the server drops them (= no translation). */
export const exerciseInputOf = (f: ExerciseForm): ExerciseInputDto => ({
  primaryMuscles: f.primaryMuscles,
  secondaryMuscles: f.secondaryMuscles,
  movements: f.movements,
  equipment: f.equipment,
  bodyweightLoaded: f.bodyweightLoaded,
  repTolerance: f.repTolerance,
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
