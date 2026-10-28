import type { Equipment, Mechanic, Movement, Muscle } from '@athletic/core';

/**
 * Starter exercise library. Kazakh names are drafts (task 024): the seed writes them as machine
 * translations, only where an exercise has no Kazakh name yet.
 *
 * repTolerance values are first guesses (pull-ups tolerate high reps worse than dips, dips worse
 * than presses) and must be calibrated from real logs.
 */
export interface SeedExercise {
  slug: string;
  /** Compound or isolation: the warm-up comes by itself for compound lifts (task 048). */
  mechanic: Mechanic;
  ru: string;
  en: string;
  /** Draft, read through in the admin area (task 029). */
  kk: string;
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
    mechanic: 'compound',
    ru: 'Подтягивания с отягощением',
    en: 'Weighted pull-up',
    kk: 'Салмақпен турникте тартылу', // вычитка
    equipment: ['pull-up-bar', 'dip-belt'],
    primary: ['lats'],
    secondary: ['biceps', 'brachioradialis', 'forearm-flexors'],
    movements: ['vertical-pull'],
    bodyweightLoaded: true,
    repTolerance: 0.9,
  },
  {
    slug: 'weighted-dip',
    mechanic: 'compound',
    ru: 'Отжимания на брусьях с отягощением',
    en: 'Weighted dip',
    kk: 'Салмақпен брусьяда итерілу', // вычитка
    equipment: ['dip-bars', 'dip-belt'],
    primary: ['chest', 'triceps'],
    secondary: ['front-delts'],
    movements: ['vertical-push'],
    bodyweightLoaded: true,
    repTolerance: 0.95,
  },
  {
    slug: 'bench-press',
    mechanic: 'compound',
    ru: 'Жим штанги лёжа',
    en: 'Bench press',
    kk: 'Жатып штанга жимі', // вычитка
    equipment: ['barbell', 'bench'],
    primary: ['chest'],
    secondary: ['triceps', 'front-delts'],
    movements: ['horizontal-push'],
  },
  // Legs
  {
    slug: 'back-squat',
    mechanic: 'compound',
    ru: 'Приседания со штангой',
    en: 'Back squat',
    kk: 'Штангамен отырып-тұру', // вычитка
    equipment: ['barbell', 'rack'],
    primary: ['quads', 'glutes'],
    secondary: ['hamstrings', 'core'],
    movements: ['squat'],
  },
  {
    slug: 'leg-press',
    mechanic: 'compound',
    ru: 'Жим ногами в тренажёре',
    en: 'Leg press',
    kk: 'Тренажёрде аяқпен жим', // вычитка
    equipment: ['machine'],
    primary: ['quads', 'glutes'],
    movements: ['squat'],
  },
  {
    slug: 'bulgarian-split-squat',
    mechanic: 'compound',
    ru: 'Присед на одной ноге с отягощением',
    en: 'Bulgarian split squat',
    kk: 'Салмақпен бір аяқпен отырып-тұру', // вычитка
    equipment: ['dumbbells', 'bench'],
    primary: ['quads', 'glutes'],
    secondary: ['hamstrings'],
    movements: ['single-leg'],
  },
  {
    slug: 'walking-lunge',
    mechanic: 'compound',
    ru: 'Выпады',
    en: 'Walking lunge',
    kk: 'Адымдау (выпад)', // вычитка
    equipment: ['dumbbells'],
    primary: ['quads', 'glutes'],
    movements: ['single-leg'],
  },
  {
    slug: 'leg-extension',
    mechanic: 'isolation',
    ru: 'Разгибание ног в тренажёре',
    en: 'Leg extension',
    kk: 'Тренажёрде аяқты жазу', // вычитка
    equipment: ['machine'],
    primary: ['quads'],
    movements: ['knee-extension'],
  },
  {
    slug: 'leg-curl',
    mechanic: 'isolation',
    ru: 'Сгибание ног в тренажёре',
    en: 'Leg curl',
    kk: 'Тренажёрде аяқты бүгу', // вычитка
    equipment: ['machine'],
    primary: ['hamstrings'],
    movements: ['knee-flexion'],
  },
  {
    slug: 'standing-calf-raise',
    mechanic: 'isolation',
    ru: 'Подъёмы на икры',
    en: 'Standing calf raise',
    kk: 'Аяқ ұшына көтерілу', // вычитка
    equipment: ['machine'],
    primary: ['calves'],
    movements: ['calf-raise'],
  },
  // Armwrestling: classified by movement, not only by muscle
  {
    slug: 'barbell-curl',
    mechanic: 'isolation',
    ru: 'Подъём штанги на бицепс',
    en: 'Barbell curl',
    kk: 'Штанганы бицепске көтеру', // вычитка
    equipment: ['barbell'],
    primary: ['biceps'],
    secondary: ['brachioradialis'],
    movements: ['angle'],
  },
  {
    slug: 'hammer-curl',
    mechanic: 'isolation',
    ru: 'Молотковые сгибания',
    en: 'Hammer curl',
    kk: 'Балғалық бүгу', // вычитка
    equipment: ['dumbbells'],
    primary: ['brachioradialis'],
    secondary: ['biceps'],
    movements: ['angle'],
  },
  {
    slug: 'wrist-curl',
    mechanic: 'isolation',
    ru: 'Сгибание кисти',
    en: 'Wrist curl',
    kk: 'Білезікті бүгу', // вычитка
    equipment: ['barbell'],
    primary: ['forearm-flexors'],
    movements: ['wrist-flexion'],
  },
  {
    slug: 'reverse-wrist-curl',
    mechanic: 'isolation',
    ru: 'Разгибание кисти',
    en: 'Reverse wrist curl',
    kk: 'Білезікті жазу', // вычитка
    equipment: ['barbell'],
    primary: ['forearm-extensors'],
    movements: ['wrist-extension'],
  },
  {
    slug: 'gripper',
    mechanic: 'isolation',
    ru: 'Кистевой эспандер',
    en: 'Hand gripper',
    kk: 'Қол эспандері', // вычитка
    equipment: ['gripper'],
    primary: ['fingers'],
    movements: ['fingers'],
  },
  {
    slug: 'cable-side-pressure',
    mechanic: 'isolation',
    ru: 'Боковое давление на блоке',
    en: 'Cable side pressure',
    kk: 'Блокта бүйірлік қысым', // вычитка
    equipment: ['cable', 'handle'],
    primary: ['chest', 'biceps'],
    secondary: ['forearm-flexors'],
    movements: ['side-pressure'],
  },
  {
    slug: 'cable-pronation',
    mechanic: 'isolation',
    ru: 'Пронация на блоке',
    en: 'Cable pronation',
    kk: 'Блокта пронация', // вычитка
    equipment: ['cable', 'handle'],
    primary: ['forearm-flexors'],
    movements: ['pronation'],
  },
  {
    slug: 'cable-supination',
    mechanic: 'isolation',
    ru: 'Супинация на блоке',
    en: 'Cable supination',
    kk: 'Блокта супинация', // вычитка
    equipment: ['cable', 'handle'],
    primary: ['biceps', 'forearm-extensors'],
    movements: ['supination'],
  },
  {
    slug: 'wrist-radial-deviation',
    mechanic: 'isolation',
    ru: 'Отведение кисти (подъём)',
    en: 'Radial deviation (rising)',
    kk: 'Білезікті әкету (көтеру)', // вычитка
    equipment: ['handle', 'loading-pin'],
    primary: ['brachioradialis', 'forearm-extensors'],
    movements: ['radial-deviation'],
  },
  {
    slug: 'wrist-ulnar-deviation',
    mechanic: 'isolation',
    ru: 'Приведение кисти',
    en: 'Ulnar deviation',
    kk: 'Білезікті әкелу', // вычитка
    equipment: ['handle', 'loading-pin'],
    primary: ['forearm-flexors'],
    movements: ['ulnar-deviation'],
  },
];
