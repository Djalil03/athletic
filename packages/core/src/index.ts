export * from './strength';
export * from './load';
export * from './progression';
export * from './progression-method';
export * from './wave-review';
export * from './rule-validation';
export * from './catalog';
export * from './nutrition';
export * from './change';
export * from './week';
export * from './overrides';
export * from './workout-diff';
export * from './notebook';

/** Self-rated recovery before a workout. Recorded only in the MVP; it does not change the plan yet. */
export type Readiness = 'green' | 'orange' | 'red';
export const READINESS_VALUES = ['green', 'orange', 'red'] as const satisfies readonly Readiness[];

export const LOCALES = ['ru', 'kk', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'ru';
export * from './exercise-history';
export * from './weight-progression';
export * from './program-catalog';
export * from './gym';
export * from './foods';
export * from './diary';
export * from './workout-v2';
export * from './idea';
export * from './food-form';
export * from './meal-parse';
export * from './water';
export * from './duration';
