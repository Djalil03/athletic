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
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

/** repTolerance an exercise may have (see ExerciseLoadProfile). */
export const REP_TOLERANCE_RANGE = [0.5, 1.2] as const;

/** Slugs of exercises and programmes: lowercase latin, digits, single hyphens. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
