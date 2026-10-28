import { nutrientsOf } from './diary';
import type { Per100 } from './foods';

/**
 * «Идея под остаток» (task 047, SPEC app-v2 N7, decision 6): a source of protein and a side that
 * fit what is left of the day's kcal and give the most protein. A hint, not a menu.
 */

export interface IdeaSettings {
  /** Below either, no idea: there is little left to plan. */
  minKcal: number;
  minProtein: number;
  /** A food counts as a source of protein from this much per 100 g. */
  proteinPer100: number;
  /** The portion may be this share smaller or larger than the usual one … */
  portionSpread: number;
  /** … in steps of this many grams. */
  gramsStep: number;
}

export const DEFAULT_IDEA_SETTINGS: IdeaSettings = {
  minKcal: 300,
  minProtein: 20,
  proteinPer100: 15,
  portionSpread: 0.5,
  gramsStep: 25,
};

export interface IdeaFood extends Per100 {
  /** The usual portion, g. */
  portionGrams: number;
}

export interface Idea<F extends IdeaFood> {
  items: { food: F; grams: number }[];
  kcal: number;
  protein: number;
}

/** The usual portion ±50 %, in steps of 25 g, ascending. */
function portions(food: IdeaFood, s: IdeaSettings): number[] {
  const from = Math.max(
    s.gramsStep,
    Math.ceil((food.portionGrams * (1 - s.portionSpread)) / s.gramsStep) * s.gramsStep,
  );
  const to = Math.max(
    from,
    Math.floor((food.portionGrams * (1 + s.portionSpread)) / s.gramsStep) * s.gramsStep,
  );
  const out: number[] = [];
  for (let g = from; g <= to; g += s.gramsStep) out.push(g);
  return out;
}

/**
 * The best pair within the remaining kcal: the most protein, then the fewest kcal; candidates
 * earlier in each list (the athlete's frequent foods first) win a tie. A protein food only when
 * no side fits. null below the thresholds or when nothing fits.
 */
export function suggestIdea<F extends IdeaFood>(
  input: {
    remaining: { kcal: number; protein: number };
    proteins: readonly F[];
    sides: readonly F[];
  },
  settings: IdeaSettings = DEFAULT_IDEA_SETTINGS,
): Idea<F> | null {
  const { remaining } = input;
  if (remaining.kcal < settings.minKcal || remaining.protein < settings.minProtein) return null;
  const proteins = input.proteins.filter((f) => f.protein >= settings.proteinPer100);
  /** The better of the best so far and these items, if they fit at all. */
  const better = (best: Idea<F> | null, items: { food: F; grams: number }[]): Idea<F> | null => {
    const n = items.map((i) => nutrientsOf(i.food, i.grams));
    const kcal = Math.round(n.reduce((s, x) => s + x.kcal, 0));
    const protein = Math.round(n.reduce((s, x) => s + x.protein, 0) * 10) / 10;
    if (kcal > remaining.kcal) return best;
    if (!best || protein > best.protein || (protein === best.protein && kcal < best.kcal))
      return { items, kcal, protein };
    return best;
  };
  let pair: Idea<F> | null = null;
  for (const p of proteins)
    for (const pg of portions(p, settings))
      for (const side of input.sides)
        for (const sg of portions(side, settings))
          pair = better(pair, [
            { food: p, grams: pg },
            { food: side, grams: sg },
          ]);
  if (pair) return pair;
  // No side, or none that fits: the protein alone.
  let alone: Idea<F> | null = null;
  for (const p of proteins)
    for (const pg of portions(p, settings)) alone = better(alone, [{ food: p, grams: pg }]);
  return alone;
}

/** When and from what the idea is made (task 057, SPEC app-v2 decision 6). */
export interface IdeaRules {
  /** Not before this local time (HH:MM). */
  from: string;
  /** A source of protein: so much per 100 g, and this share of its kcal from protein. */
  proteinShare: number;
  /** A side: so many carbs per 100 g, little protein and fat, kcal of a cooked one. */
  side: { carbs: number; maxProtein: number; maxFat: number; kcal: [number, number] };
  /** The meals' usual times; one's own meals have none. */
  mealTimes: Record<'breakfast' | 'lunch' | 'snack' | 'dinner', string>;
}

export const DEFAULT_IDEA_RULES: IdeaRules = {
  from: '15:00',
  proteinShare: 0.4,
  side: { carbs: 15, maxProtein: 10, maxFat: 5, kcal: [60, 200] },
  mealTimes: { breakfast: '09:00', lunch: '13:00', snack: '16:00', dinner: '19:00' },
};

/** Chicken breast, fish, cottage cheese — not nuts or hard cheese (most of their kcal is fat). */
export const isIdeaProtein = (
  f: Per100,
  rules: IdeaRules = DEFAULT_IDEA_RULES,
  settings: IdeaSettings = DEFAULT_IDEA_SETTINGS,
) => f.protein >= settings.proteinPer100 && f.protein * 4 >= rules.proteinShare * f.kcal;

/** Buckwheat, rice, potatoes as cooked — not bread or dry cereal. */
export const isIdeaSide = (f: Per100, rules: IdeaRules = DEFAULT_IDEA_RULES) =>
  f.carbs >= rules.side.carbs &&
  f.protein < rules.side.maxProtein &&
  f.fat < rules.side.maxFat &&
  f.kcal >= rules.side.kcal[0] &&
  f.kcal <= rules.side.kcal[1];

/**
 * The meal to add the idea to: the nearest one still empty from now on (by its usual time), else
 * the last one shown. One's own meals have no time and are only that last resort.
 */
export function ideaMeal<M extends { key: string | null; position: number; empty: boolean }>(
  meals: readonly M[],
  localTime: string,
  rules: IdeaRules = DEFAULT_IDEA_RULES,
): M | null {
  const timeOf = (m: M) =>
    m.key && m.key in rules.mealTimes
      ? rules.mealTimes[m.key as keyof IdeaRules['mealTimes']]
      : null;
  const ahead = meals
    .filter((m) => m.empty && (timeOf(m) ?? '') >= localTime)
    .sort((a, b) => (timeOf(a) ?? '').localeCompare(timeOf(b) ?? ''));
  return ahead[0] ?? [...meals].sort((a, b) => a.position - b.position).at(-1) ?? null;
}
