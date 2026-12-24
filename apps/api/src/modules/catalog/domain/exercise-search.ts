import {
  MUSCLE_GROUPS,
  STRENGTH_CATEGORIES,
  type Equipment,
  type ExerciseCategory,
  type ExerciseLevel,
  type Muscle,
  type MuscleGroup,
} from '@athletic/core';
import type { Exercise } from './exercise.js';

/**
 * A search of the catalogue (task 025, SPEC exercise-catalog S1–S3): a text with typos forgiven,
 * filters, a page at a time.
 */
export interface ExerciseSearch {
  /** Name or alias in the user's language, then Russian, then English. */
  query: string | null;
  /** Primary muscles in this group. */
  muscleGroup: MuscleGroup | null;
  /** Primary or secondary. */
  muscle: Muscle | null;
  /** Uses any of these. */
  equipment: Equipment[];
  /** Everything it needs is in the user's gym (body-only always is); ignored while not set. */
  myGym: boolean;
  categories: readonly ExerciseCategory[];
  level: ExerciseLevel | null;
  /** The exercise being replaced: without a text the order follows it (task 066). */
  similarTo: SimilarTo | null;
  offset: number;
  limit: number;
}

/** What a replacement is compared by: the primary muscles and the kind of force (push, pull). */
export interface SimilarTo {
  primaryMuscles: readonly string[];
  force: string | null;
}

export interface ExerciseHit {
  exercise: Exercise;
  /** In the user's workouts of the last 30 days. */
  recent: boolean;
}

export const SEARCH_SETTINGS = {
  /** pg_trgm similarity (or word similarity) a name or alias needs to match (S1). */
  similarity: 0.3,
  /** Days a done exercise counts as "recent" (S3). */
  recentDays: 30,
  limit: 20,
  maxLimit: 50,
};

export const defaultCategories = (categories: readonly ExerciseCategory[] | undefined) =>
  categories?.length ? categories : STRENGTH_CATEGORIES;

export const groupMuscles = (group: MuscleGroup): readonly Muscle[] => MUSCLE_GROUPS[group];
