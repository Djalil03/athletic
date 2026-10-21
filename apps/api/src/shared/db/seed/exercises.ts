import type { Equipment, Movement, Muscle } from '@athletic/core';

/**
 * Starter exercise library. Kazakh names are left empty on purpose — the API falls back to
 * Russian until they are filled in the admin panel.
 *
 * repTolerance values are first guesses (pull-ups tolerate high reps worse than dips, dips worse
 * than presses) and must be calibrated from real logs.
 */
export interface SeedExercise {
  slug: string;
  ru: string;
  en: string;
  equipment: Equipment[];
  primary: Muscle[];
  secondary?: Muscle[];
  movements: Movement[];
  bodyweightLoaded?: boolean;
  repTolerance?: number;
}

export const SEED_EXERCISES: SeedExercise[] = [
  // Streetlifting
  {
    slug: 'weighted-pull-up',
    ru: 'Подтягивания с отягощением',
    en: 'Weighted pull-up',
    equipment: ['pull-up-bar', 'dip-belt'],
    primary: ['lats'],
    secondary: ['biceps', 'brachioradialis', 'forearm-flexors'],
    movements: ['vertical-pull'],
    bodyweightLoaded: true,
    repTolerance: 0.9,
  },
  {
    slug: 'weighted-dip',
    ru: 'Отжимания на брусьях с отягощением',
    en: 'Weighted dip',
    equipment: ['dip-bars', 'dip-belt'],
    primary: ['chest', 'triceps'],
    secondary: ['front-delts'],
    movements: ['vertical-push'],
    bodyweightLoaded: true,
    repTolerance: 0.95,
  },
  {
    slug: 'bench-press',
    ru: 'Жим штанги лёжа',
    en: 'Bench press',
    equipment: ['barbell', 'bench'],
    primary: ['chest'],
    secondary: ['triceps', 'front-delts'],
    movements: ['horizontal-push'],
  },
  // Legs
  {
    slug: 'back-squat',
    ru: 'Приседания со штангой',
    en: 'Back squat',
    equipment: ['barbell', 'rack'],
    primary: ['quads', 'glutes'],
    secondary: ['hamstrings', 'core'],
    movements: ['squat'],
  },
  {
    slug: 'leg-press',
    ru: 'Жим ногами в тренажёре',
    en: 'Leg press',
    equipment: ['machine'],
    primary: ['quads', 'glutes'],
    movements: ['squat'],
  },
  {
    slug: 'bulgarian-split-squat',
    ru: 'Присед на одной ноге с отягощением',
    en: 'Bulgarian split squat',
    equipment: ['dumbbells', 'bench'],
    primary: ['quads', 'glutes'],
    secondary: ['hamstrings'],
    movements: ['single-leg'],
  },
  {
    slug: 'walking-lunge',
    ru: 'Выпады',
    en: 'Walking lunge',
    equipment: ['dumbbells'],
    primary: ['quads', 'glutes'],
    movements: ['single-leg'],
  },
  {
    slug: 'leg-extension',
    ru: 'Разгибание ног в тренажёре',
    en: 'Leg extension',
    equipment: ['machine'],
    primary: ['quads'],
    movements: ['knee-extension'],
  },
  {
    slug: 'leg-curl',
    ru: 'Сгибание ног в тренажёре',
    en: 'Leg curl',
    equipment: ['machine'],
    primary: ['hamstrings'],
    movements: ['knee-flexion'],
  },
  {
    slug: 'standing-calf-raise',
    ru: 'Подъёмы на икры',
    en: 'Standing calf raise',
    equipment: ['machine'],
    primary: ['calves'],
    movements: ['calf-raise'],
  },
  // Armwrestling: classified by movement, not only by muscle
  {
    slug: 'barbell-curl',
    ru: 'Подъём штанги на бицепс',
    en: 'Barbell curl',
    equipment: ['barbell'],
    primary: ['biceps'],
    secondary: ['brachioradialis'],
    movements: ['angle'],
  },
  {
    slug: 'hammer-curl',
    ru: 'Молотковые сгибания',
    en: 'Hammer curl',
    equipment: ['dumbbells'],
    primary: ['brachioradialis'],
    secondary: ['biceps'],
    movements: ['angle'],
  },
  {
    slug: 'wrist-curl',
    ru: 'Сгибание кисти',
    en: 'Wrist curl',
    equipment: ['barbell'],
    primary: ['forearm-flexors'],
    movements: ['wrist-flexion'],
  },
  {
    slug: 'reverse-wrist-curl',
    ru: 'Разгибание кисти',
    en: 'Reverse wrist curl',
    equipment: ['barbell'],
    primary: ['forearm-extensors'],
    movements: ['wrist-extension'],
  },
  {
    slug: 'gripper',
    ru: 'Кистевой эспандер',
    en: 'Hand gripper',
    equipment: ['gripper'],
    primary: ['fingers'],
    movements: ['fingers'],
  },
  {
    slug: 'cable-side-pressure',
    ru: 'Боковое давление на блоке',
    en: 'Cable side pressure',
    equipment: ['cable', 'handle'],
    primary: ['chest', 'biceps'],
    secondary: ['forearm-flexors'],
    movements: ['side-pressure'],
  },
  {
    slug: 'cable-pronation',
    ru: 'Пронация на блоке',
    en: 'Cable pronation',
    equipment: ['cable', 'handle'],
    primary: ['forearm-flexors'],
    movements: ['pronation'],
  },
  {
    slug: 'cable-supination',
    ru: 'Супинация на блоке',
    en: 'Cable supination',
    equipment: ['cable', 'handle'],
    primary: ['biceps', 'forearm-extensors'],
    movements: ['supination'],
  },
  {
    slug: 'wrist-radial-deviation',
    ru: 'Отведение кисти (подъём)',
    en: 'Radial deviation (rising)',
    equipment: ['handle', 'loading-pin'],
    primary: ['brachioradialis', 'forearm-extensors'],
    movements: ['radial-deviation'],
  },
  {
    slug: 'wrist-ulnar-deviation',
    ru: 'Приведение кисти',
    en: 'Ulnar deviation',
    equipment: ['handle', 'loading-pin'],
    primary: ['forearm-flexors'],
    movements: ['ulnar-deviation'],
  },
];
