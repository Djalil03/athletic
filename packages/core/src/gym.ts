import { ALWAYS_AVAILABLE } from './catalog';

/**
 * «Мой зал» (SPEC exercise-catalog S2, programs 4): an exercise fits when all its equipment is in
 * the gym; the athlete's own body always is. No gym set yet: everything fits. The search filters
 * the same way on the server.
 */
export function fitsGym(equipment: readonly string[], gym: readonly string[] | null): boolean {
  if (gym === null) return true;
  return equipment.every(
    (e) => gym.includes(e) || (ALWAYS_AVAILABLE as readonly string[]).includes(e),
  );
}

export interface GymSlot<E extends { id: string; equipment: readonly string[] }> {
  slotId: string;
  exercise: E;
  alternatives: readonly E[];
}

export interface GymSwap<E> {
  slotId: string;
  exercise: E;
  /** The first alternative of the slot the gym has; null when none does (pick one by hand). */
  replacement: E | null;
}

/** Slots whose exercise the gym lacks, each with the swap offered at the start of a programme. */
export function gymSwaps<E extends { id: string; equipment: readonly string[] }>(
  slots: readonly GymSlot<E>[],
  gym: readonly string[] | null,
): GymSwap<E>[] {
  const seen = new Set<string>();
  return slots.flatMap((s) => {
    if (seen.has(s.slotId) || fitsGym(s.exercise.equipment, gym)) return [];
    seen.add(s.slotId);
    return [
      {
        slotId: s.slotId,
        exercise: s.exercise,
        replacement: s.alternatives.find((a) => fitsGym(a.equipment, gym)) ?? null,
      },
    ];
  });
}
