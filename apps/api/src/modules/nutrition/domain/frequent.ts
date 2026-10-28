import type { MeasureKey } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { FoodEntry } from './diary.js';

/** «Частое» (SPEC app-v2 N1, decision 1): pinned first, then the most frequent, so many in all. */
export const FREQUENT = { frequent: 3, max: 6, days: 30 } as const;

export interface FoodPin {
  id: Id;
  mealId: Id;
  foodId: Id;
  position: number;
}

/** The amount entered last time: «2 шт» stays «2 шт». */
export interface PastAmount {
  grams: number;
  measureKey: MeasureKey | null;
  measureAmount: number | null;
}

export interface FrequentFood {
  foodId: Id;
  /** The pin, when it is pinned. */
  pinId: Id | null;
  /** Last time's amount; null for a pinned food never written. */
  amount: PastAmount | null;
}

const amountOf = (e: FoodEntry): PastAmount => ({
  grams: e.grams,
  measureKey: e.measureKey,
  measureAmount: e.measureAmount,
});

/**
 * What goes under a meal: its pins in their order, then the foods written into this meal most
 * often in the window (`entries`, newest first) — ties to the one written last — without the
 * pinned ones. A pinned food takes its last amount from `latest` (any meal) when the meal has none.
 */
export function frequentOf(
  entries: readonly FoodEntry[],
  pins: readonly FoodPin[],
  latest: ReadonlyMap<Id, FoodEntry>,
  settings: { frequent: number; max: number } = FREQUENT,
): FrequentFood[] {
  const lastIn = new Map<Id, FoodEntry>();
  const counts = new Map<Id, number>();
  for (const e of entries) {
    if (!lastIn.has(e.foodId)) lastIn.set(e.foodId, e);
    counts.set(e.foodId, (counts.get(e.foodId) ?? 0) + 1);
  }
  const pinned: FrequentFood[] = [...pins]
    .sort((a, b) => a.position - b.position)
    .slice(0, settings.max)
    .map((p) => {
      const last = lastIn.get(p.foodId) ?? latest.get(p.foodId);
      return { foodId: p.foodId, pinId: p.id, amount: last ? amountOf(last) : null };
    });
  const taken = new Set(pinned.map((p) => p.foodId));
  // Insertion order of `lastIn` is newest first: a stable sort keeps the last written first.
  const often = [...lastIn.keys()]
    .filter((id) => !taken.has(id))
    .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
    .slice(0, Math.min(settings.frequent, settings.max - pinned.length))
    .map((id) => ({ foodId: id, pinId: null, amount: amountOf(lastIn.get(id)!) }));
  return [...pinned, ...often];
}
