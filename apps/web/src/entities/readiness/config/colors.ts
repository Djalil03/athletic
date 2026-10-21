import type { Readiness } from '@athletic/core';

/** The recovery traffic light: green, orange, red. */
export const READINESS_COLOR: Record<Readiness, string> = {
  green: 'var(--color-plate-green)',
  orange: 'var(--color-ready-orange)',
  red: 'var(--color-plate-red)',
};
