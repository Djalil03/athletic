import type { Id } from '../../../shared/kernel/index.js';

export interface ExerciseTranslation {
  locale: string;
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
}
