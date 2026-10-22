/**
 * Daily calorie and macro targets (task 039, SPEC nutrition 4 and decision 1): Mifflin–St Jeor ×
 * activity × goal; protein and fat per kg of body weight, the rest carbohydrates.
 */

export type Sex = 'male' | 'female';
export const SEXES = ['male', 'female'] as const satisfies readonly Sex[];

/** Five levels; the app describes each («сидячая работа, 1–3 тренировки в неделю», …). */
export const ACTIVITY_LEVELS = ['sedentary', 'light', 'moderate', 'high', 'athlete'] as const;
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];

/** Сушка / поддержание / набор. */
export const NUTRITION_GOALS = ['cut', 'maintain', 'bulk'] as const;
export type NutritionGoal = (typeof NUTRITION_GOALS)[number];

export interface NutritionSettings {
  activityFactors: Record<ActivityLevel, number>;
  /** Share of maintenance added: −15 % to cut, +10 % to bulk. */
  goalModifiers: Record<NutritionGoal, number>;
  proteinPerKg: number;
  fatPerKg: number;
  /** kcal are rounded to this; grams to 1. */
  kcalStep: number;
}

export const DEFAULT_NUTRITION_SETTINGS: NutritionSettings = {
  activityFactors: { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725, athlete: 1.9 },
  goalModifiers: { cut: -0.15, maintain: 0, bulk: 0.1 },
  proteinPerKg: 2.0,
  fatPerKg: 0.9,
  kcalStep: 10,
};

export interface BodyProfile {
  sex: Sex;
  weightKg: number;
  heightCm: number;
  ageYears: number;
  activity: ActivityLevel;
}

export interface MacroTargets {
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
}

export const KCAL_PER_G = { protein: 4, fat: 9, carbs: 4 } as const;

export function basalMetabolicRate(p: Omit<BodyProfile, 'activity'>): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.ageYears;
  return p.sex === 'male' ? base + 5 : base - 161;
}

export function dailyTargets(
  profile: BodyProfile,
  goal: NutritionGoal,
  settings: Partial<NutritionSettings> = {},
): MacroTargets {
  const s = { ...DEFAULT_NUTRITION_SETTINGS, ...settings };
  const tdee = basalMetabolicRate(profile) * s.activityFactors[profile.activity];
  const kcal = Math.round((tdee * (1 + s.goalModifiers[goal])) / s.kcalStep) * s.kcalStep;
  const proteinG = Math.round(profile.weightKg * s.proteinPerKg);
  const fatG = Math.round(profile.weightKg * s.fatPerKg);
  const rest = kcal - proteinG * KCAL_PER_G.protein - fatG * KCAL_PER_G.fat;
  const carbsG = Math.max(0, Math.round(rest / KCAL_PER_G.carbs));
  return { kcal, proteinG, fatG, carbsG };
}

/** Full years on a local date (`YYYY-MM-DD`) of someone born on another. */
export function ageOn(birthDate: string, date: string): number {
  const parts = (iso: string) => {
    const [y = 0, m = 0, d = 0] = iso.split('-').map(Number);
    return [y, m, d] as const;
  };
  const [by, bm, bd] = parts(birthDate);
  const [y, m, d] = parts(date);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

export const NUTRITION_PROFILE_LIMITS = {
  heightCm: [100, 250],
  ageYears: [14, 100],
  kcal: [800, 8000],
  grams: [0, 1000],
} as const;

export interface NutritionProfileInput {
  sex: string;
  birthDate: string;
  heightCm: number;
  activity: string;
  goal: string;
  customTargets: MacroTargets | null;
}

const inRange = (v: number, [min, max]: readonly [number, number]) =>
  Number.isFinite(v) && v >= min && v <= max;

/** `path:code` errors of a nutrition profile, as the API and the questionnaire check it. */
export function validateNutritionProfile(p: NutritionProfileInput, today: string): string[] {
  const errors: string[] = [];
  if (!(SEXES as readonly string[]).includes(p.sex)) errors.push('sex:invalid');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.birthDate) || Number.isNaN(Date.parse(p.birthDate)))
    errors.push('birthDate:invalid');
  else if (!inRange(ageOn(p.birthDate, today), NUTRITION_PROFILE_LIMITS.ageYears))
    errors.push('birthDate:out_of_range');
  if (!inRange(p.heightCm, NUTRITION_PROFILE_LIMITS.heightCm)) errors.push('heightCm:out_of_range');
  if (!(ACTIVITY_LEVELS as readonly string[]).includes(p.activity)) errors.push('activity:invalid');
  if (!(NUTRITION_GOALS as readonly string[]).includes(p.goal)) errors.push('goal:invalid');
  if (p.customTargets) {
    const c = p.customTargets;
    if (!inRange(c.kcal, NUTRITION_PROFILE_LIMITS.kcal))
      errors.push('customTargets.kcal:out_of_range');
    for (const k of ['proteinG', 'fatG', 'carbsG'] as const)
      if (!inRange(c[k], NUTRITION_PROFILE_LIMITS.grams))
        errors.push(`customTargets.${k}:out_of_range`);
  }
  return errors;
}

/** Nutrients of a portion from per-100 g values. */
export function portion(per100g: MacroTargets, grams: number): MacroTargets {
  const k = grams / 100;
  return {
    kcal: Math.round(per100g.kcal * k),
    proteinG: round1(per100g.proteinG * k),
    fatG: round1(per100g.fatG * k),
    carbsG: round1(per100g.carbsG * k),
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;
