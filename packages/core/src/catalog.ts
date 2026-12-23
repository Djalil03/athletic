/**
 * Exercise catalogue vocabularies. Keys are stored in the database; their names live in the web
 * i18n files (catalog.muscle.*, catalog.movement.*, catalog.equipment.*).
 */

export const MUSCLES = [
  'chest',
  'front-delts',
  'side-delts',
  'rear-delts',
  'triceps',
  'biceps',
  'brachioradialis',
  'forearm-flexors',
  'forearm-extensors',
  'fingers',
  'lats',
  'upper-back',
  'traps',
  'lower-back',
  'core',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'calves',
  'abductors',
  'neck',
] as const;
export type Muscle = (typeof MUSCLES)[number];

/** General movement patterns. */
export const BASE_MOVEMENTS = [
  'vertical-pull',
  'vertical-push',
  'horizontal-pull',
  'horizontal-push',
  'squat',
  'hinge',
  'single-leg',
  'knee-extension',
  'knee-flexion',
  'calf-raise',
  'carry',
  'trunk',
] as const;

/** Armwrestling: the table is won by these directions, so exercises are classified by them. */
export const ARM_MOVEMENTS = [
  'angle',
  'pronation',
  'supination',
  'side-pressure',
  'radial-deviation',
  'ulnar-deviation',
  'wrist-flexion',
  'wrist-extension',
  'fingers',
] as const;

export const MOVEMENTS = [...BASE_MOVEMENTS, ...ARM_MOVEMENTS] as const;
export type Movement = (typeof MOVEMENTS)[number];

export const EQUIPMENT = [
  'barbell',
  'dumbbells',
  'kettlebell',
  'machine',
  'cable',
  'handle',
  'loading-pin',
  'bench',
  'rack',
  'pull-up-bar',
  'dip-bars',
  'dip-belt',
  'gripper',
  'bands',
  'ez-bar',
  'medicine-ball',
  'exercise-ball',
  'foam-roll',
  'body-only',
  'other',
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

/** Equipment every gym has: the athlete's own body (SPEC exercise-catalog S2, "Мой зал"). */
export const ALWAYS_AVAILABLE: readonly Equipment[] = ['body-only'];

/**
 * Muscles by the groups of the search filter (SPEC exercise-catalog S2); every muscle is in
 * exactly one group.
 */
export const MUSCLE_GROUPS = {
  chest: ['chest'],
  back: ['lats', 'upper-back', 'traps', 'lower-back'],
  shoulders: ['front-delts', 'side-delts', 'rear-delts'],
  arms: ['biceps', 'triceps'],
  forearms: ['brachioradialis', 'forearm-flexors', 'forearm-extensors', 'fingers'],
  core: ['core', 'neck'],
  legs: ['glutes', 'quads', 'hamstrings', 'adductors', 'abductors', 'calves'],
} as const satisfies Record<string, readonly Muscle[]>;
export type MuscleGroup = keyof typeof MUSCLE_GROUPS;
export const MUSCLE_GROUP_KEYS = Object.keys(MUSCLE_GROUPS) as MuscleGroup[];

/** Kinds of training an exercise belongs to (free-exercise-db categories, task 023). */
export const EXERCISE_CATEGORIES = [
  'strength',
  'powerlifting',
  'olympic',
  'strongman',
  'plyometrics',
  'stretching',
  'cardio',
] as const;
export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number];
/** What the search shows when no category is chosen. */
export const STRENGTH_CATEGORIES = EXERCISE_CATEGORIES.slice(0, 4) as readonly ExerciseCategory[];

export const EXERCISE_LEVELS = ['beginner', 'intermediate', 'expert'] as const;
export type ExerciseLevel = (typeof EXERCISE_LEVELS)[number];

export const MECHANICS = ['compound', 'isolation'] as const;
export type Mechanic = (typeof MECHANICS)[number];

export const FORCES = ['push', 'pull', 'static'] as const;
export type Force = (typeof FORCES)[number];

/** Where an exercise comes from: ours, the imported set, or an athlete's own. */
export const EXERCISE_SOURCES = ['athletic', 'free-exercise-db', 'user'] as const;
export type ExerciseSource = (typeof EXERCISE_SOURCES)[number];

/** A translation is a machine draft until someone has read it through. */
export const TRANSLATION_STATUSES = ['machine', 'reviewed'] as const;
export type TranslationStatus = (typeof TRANSLATION_STATUSES)[number];

/** repTolerance an exercise may have (see ExerciseLoadProfile). */
export const REP_TOLERANCE_RANGE = [0.5, 1.2] as const;

/** Slugs of exercises and programmes: lowercase latin, digits, single hyphens. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Equipment whose weight is the whole point of a set: the bar, the dumbbell, the stack, plates. */
export const LOADED_EQUIPMENT: readonly Equipment[] = [
  'barbell',
  'ez-bar',
  'dumbbells',
  'kettlebell',
  'cable',
  'machine',
  'loading-pin',
];

/**
 * Does a set of this exercise need a weight typed (task 061)? Yes with a bar, dumbbells, a
 * kettlebell, a cable, a machine or plates: an empty weight there is a forgotten one, not zero.
 * Bands, the body and the like do not; nor do pull-ups and dips (`bodyweightLoaded`), where
 * «без веса» is a choice the athlete makes and a weight is only extra.
 */
export function needsWeight(exercise: {
  equipment: readonly string[];
  bodyweightLoaded?: boolean;
}): boolean {
  if (exercise.bodyweightLoaded) return false;
  return exercise.equipment.some((e) => (LOADED_EQUIPMENT as readonly string[]).includes(e));
}
