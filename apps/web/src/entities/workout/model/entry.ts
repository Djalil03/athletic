/** What the user has entered for one set of the workout in progress. */
export interface SetEntry {
  load: string;
  reps: number;
  done: boolean;
}

/** One exercise as it is being logged: the exercise done and its sets. */
export interface ExerciseEntry {
  exerciseId: string;
  sets: SetEntry[];
}
