/** Water by glasses (SPEC app-v2 decision 2, H4, N8): the same numbers for API, web and Flutter. */

export interface WaterSettings {
  /** One glass, ml. */
  glassMl: number;
  /** The goal by body weight, ml per kg. */
  mlPerKg: number;
  /** The goal is rounded to this, ml. */
  roundToMl: number;
  /** The goal with no body weight, ml. */
  fallbackMl: number;
  /** Glasses a day the diary takes. */
  maxGlasses: number;
  /** Glasses always shown, even with a smaller goal. */
  minGlassesShown: number;
}

export const DEFAULT_WATER_SETTINGS: WaterSettings = {
  glassMl: 250,
  mlPerKg: 33,
  roundToMl: 250,
  fallbackMl: 2500,
  maxGlasses: 20,
  minGlassesShown: 12,
};

/** The day's goal, ml: one's own, else 33 ml × body weight to the nearest 250, else 2 500. */
export function waterGoalMl(
  ownMl: number | null,
  bodyweightKg: number | null,
  settings: WaterSettings = DEFAULT_WATER_SETTINGS,
): number {
  if (ownMl !== null && ownMl > 0) return ownMl;
  if (bodyweightKg === null || bodyweightKg <= 0) return settings.fallbackMl;
  const ml = bodyweightKg * settings.mlPerKg;
  return Math.max(settings.roundToMl, Math.round(ml / settings.roundToMl) * settings.roundToMl);
}

/** How many glasses the card shows: 12, or as many as the goal takes, up to 20. */
export function glassesShown(
  goalMl: number,
  settings: WaterSettings = DEFAULT_WATER_SETTINGS,
): number {
  const goal = Math.ceil(goalMl / settings.glassMl);
  return Math.min(settings.maxGlasses, Math.max(settings.minGlassesShown, goal));
}
