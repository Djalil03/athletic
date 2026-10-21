import type { TFunction } from 'i18next';
import { formatKg } from '@/shared/lib';

/** Largest first, as the screen lists them: +5, +2,5, keep, back. */
export const displayOrder = (options: readonly number[]): number[] =>
  [...options].sort((a, b) => b - a);

/** "+5", "+2,5", "Оставить", "Вернуть". */
export function optionLabel(increment: number, t: TFunction, locale: string): string {
  if (increment === 0) return t('review.optionKeep');
  if (increment < 0) return t('review.optionBack');
  return `+${formatKg(increment, locale)}`;
}
