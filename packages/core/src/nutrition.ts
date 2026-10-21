/** Daily calorie and macro targets (Mifflin–St Jeor × activity × phase). */

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'high' | 'veryHigh';
export type NutritionPhase = 'bulk' | 'maintain' | 'cut';

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  high: 1.725,
  veryHigh: 1.9,
};

export const PHASE_MODIFIERS: Record<NutritionPhase, number> = {
  bulk: 0.1,
  maintain: 0,
  cut: -0.2,
};

export interface NutritionSettings {
  proteinPerKg: number;
  fatPerKg: number;
  phaseModifiers: Record<NutritionPhase, number>;
}

export const DEFAULT_NUTRITION_SETTINGS: NutritionSettings = {
  proteinPerKg: 2.0,
  fatPerKg: 0.9,
  phaseModifiers: PHASE_MODIFIERS,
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
  phase: NutritionPhase,
  settings: Partial<NutritionSettings> = {},
): MacroTargets {
  const s = { ...DEFAULT_NUTRITION_SETTINGS, ...settings };
  const tdee = basalMetabolicRate(profile) * ACTIVITY_FACTORS[profile.activity];
  const kcal = Math.round(tdee * (1 + s.phaseModifiers[phase]));
  const proteinG = Math.round(profile.weightKg * s.proteinPerKg);
  const fatG = Math.round(profile.weightKg * s.fatPerKg);
  const rest = kcal - proteinG * KCAL_PER_G.protein - fatG * KCAL_PER_G.fat;
  const carbsG = Math.max(0, Math.round(rest / KCAL_PER_G.carbs));
  return { kcal, proteinG, fatG, carbsG };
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
