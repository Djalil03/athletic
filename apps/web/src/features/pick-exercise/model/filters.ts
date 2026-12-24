import type {
  Equipment,
  ExerciseCategory,
  ExerciseLevel,
  Muscle,
  MuscleGroup,
} from '@athletic/core';
import type { ListExercisesParams } from '@/shared/api';

/**
 * The filters of the exercise picker (task 026, SPEC exercise-catalog S2). Empty categories mean
 * the server's default: the strength kinds.
 */
export interface PickerFilters {
  myGym: boolean;
  /** A whole group or one muscle of it, not both. */
  muscleGroup: MuscleGroup | null;
  muscle: Muscle | null;
  equipment: Equipment[];
  categories: ExerciseCategory[];
  level: ExerciseLevel | null;
}

/** "Мой зал" is on from the start once the profile has one. */
export const initialFilters = (gym: readonly string[] | null | undefined): PickerFilters => ({
  myGym: (gym?.length ?? 0) > 0,
  muscleGroup: null,
  muscle: null,
  equipment: [],
  categories: [],
  level: null,
});

export const PAGE_SIZE = 30;

export function searchParams(
  f: PickerFilters,
  query: string,
  similarTo?: string,
): ListExercisesParams {
  return {
    limit: PAGE_SIZE,
    ...(query && { query }),
    ...(similarTo && !query && { similarTo }),
    ...(f.myGym && { myGym: true }),
    ...(f.muscleGroup && { muscleGroup: f.muscleGroup }),
    ...(f.muscle && { muscle: f.muscle }),
    ...(f.equipment.length > 0 && { equipment: f.equipment }),
    ...(f.categories.length > 0 && { category: f.categories }),
    ...(f.level && { level: f.level }),
  };
}

/** One chosen filter, shown as a chip with "×". */
export type ActiveFilter =
  | { kind: 'muscleGroup'; value: MuscleGroup }
  | { kind: 'muscle'; value: Muscle }
  | { kind: 'equipment'; value: Equipment }
  | { kind: 'category'; value: ExerciseCategory }
  | { kind: 'level'; value: ExerciseLevel };

export function activeFilters(f: PickerFilters): ActiveFilter[] {
  return [
    ...(f.muscleGroup ? [{ kind: 'muscleGroup', value: f.muscleGroup } as const] : []),
    ...(f.muscle ? [{ kind: 'muscle', value: f.muscle } as const] : []),
    ...f.equipment.map((value) => ({ kind: 'equipment', value }) as const),
    ...f.categories.map((value) => ({ kind: 'category', value }) as const),
    ...(f.level ? [{ kind: 'level', value: f.level } as const] : []),
  ];
}

export function withoutFilter(f: PickerFilters, a: ActiveFilter): PickerFilters {
  switch (a.kind) {
    case 'muscleGroup':
      return { ...f, muscleGroup: null };
    case 'muscle':
      return { ...f, muscle: null };
    case 'equipment':
      return { ...f, equipment: f.equipment.filter((e) => e !== a.value) };
    case 'category':
      return { ...f, categories: f.categories.filter((c) => c !== a.value) };
    case 'level':
      return { ...f, level: null };
  }
}

/** Picking a group drops a muscle and the other way round. */
export const withMuscleGroup = (f: PickerFilters, g: MuscleGroup | null): PickerFilters => ({
  ...f,
  muscleGroup: f.muscleGroup === g ? null : g,
  muscle: null,
});
export const withMuscle = (f: PickerFilters, m: Muscle | null): PickerFilters => ({
  ...f,
  muscle: f.muscle === m ? null : m,
  muscleGroup: null,
});

export const toggle = <T>(list: readonly T[], v: T): T[] =>
  list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
