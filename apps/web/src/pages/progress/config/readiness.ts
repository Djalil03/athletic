import type { Readiness } from '@athletic/core';

/** The recovery traffic light as token colours (chart points, the history feed). */
export const READINESS_COLOR: Record<Readiness, string> = {
  green: 'var(--ready-good)',
  orange: 'var(--ready-mid)',
  red: 'var(--ready-low)',
};
