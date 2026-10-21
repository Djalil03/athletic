/** Cycle phases and the competition-plate colour that marks each one. */
export type Phase = 'accumulation' | 'intensification' | 'realization' | 'deload';

export const PHASE_COLOR: Record<Phase, string> = {
  accumulation: 'var(--color-plate-blue)',
  intensification: 'var(--color-plate-yellow)',
  realization: 'var(--color-plate-red)',
  deload: 'var(--color-plate-green)',
};

const ORDER: Phase[] = ['accumulation', 'intensification', 'realization'];

/**
 * Strength variant: the phase changes every week (6–8 → 4–5 → 2–3 → deload).
 * Volume variant: it changes every block (10s → 9s → 8s).
 */
export function phaseOf(
  variant: string,
  block: number,
  week: number,
  weeksPerBlock: number,
): Phase {
  if (variant === 'volume') return ORDER[Math.min(block, ORDER.length - 1)];
  if (weeksPerBlock >= 4 && week === weeksPerBlock - 1) return 'deload';
  return ORDER[Math.min(week, ORDER.length - 1)];
}

/** Kilograms without trailing zeros: 32.5, 15, 1.25 */
export const kg = (value: number) => (Math.round(value * 100) / 100).toString().replace('.', ',');
