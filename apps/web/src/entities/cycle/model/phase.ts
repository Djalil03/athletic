import type { CyclePhase } from '@athletic/core';

/**
 * Cycle phases come from the API (today, programme detail) or from core's cycleOutline (the
 * admin preview); the web never works them out itself. Each has a colour token.
 */
export type Phase = CyclePhase;

export const PHASE_COLOR: Record<Phase, string> = {
  accumulation: 'var(--phase-accumulation)',
  intensification: 'var(--phase-intensification)',
  realization: 'var(--phase-realization)',
  deload: 'var(--phase-deload)',
};

/** Index of a week in the cycle array (a week per entry, block by block). */
export const weekIndex = (p: { block: number; week: number; weeksPerBlock: number }) =>
  p.block * p.weeksPerBlock + p.week;

/** The phase of a position in a cycle from the API; accumulation if the cycle has no such week. */
export const phaseAt = (
  cycle: readonly { phase: Phase }[],
  p: { block: number; week: number; weeksPerBlock: number },
): Phase => cycle[weekIndex(p)]?.phase ?? 'accumulation';
