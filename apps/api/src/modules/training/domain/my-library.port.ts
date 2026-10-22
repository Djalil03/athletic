import type { Id } from '../../../shared/kernel/index.js';

/** «Мои тренировки» and «моя программа» as training needs them; the catalog module writes them. */

export interface MyWorkoutExercise {
  id: Id | null;
  exerciseId: Id;
  sets: number;
  repsMin: number;
  repsMax: number;
}

export interface MyWorkoutDraft {
  name: string;
  exercises: MyWorkoutExercise[];
}

export interface MyWorkout extends MyWorkoutDraft {
  id: Id;
  exercises: (MyWorkoutExercise & { id: Id })[];
  inPrograms: number;
}

export interface MyProgramDraft {
  name: string;
  sessionIds: Id[];
  method: 'double' | 'none';
}

export interface MyLibrary {
  /** The container programme of the athlete's «мои тренировки». */
  containerOf(userId: Id): Promise<Id>;
  list(userId: Id): Promise<MyWorkout[]>;
  get(userId: Id, id: Id): Promise<MyWorkout>;
  create(userId: Id, draft: MyWorkoutDraft): Promise<MyWorkout>;
  replace(userId: Id, id: Id, draft: MyWorkoutDraft): Promise<MyWorkout>;
  remove(userId: Id, id: Id): Promise<void>;
  createProgram(userId: Id, draft: MyProgramDraft): Promise<Id>;
  replaceProgram(userId: Id, programId: Id, draft: MyProgramDraft): Promise<void>;
}

export const MY_LIBRARY = Symbol('MyLibrary');
