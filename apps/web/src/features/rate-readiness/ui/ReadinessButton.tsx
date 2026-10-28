import type { Readiness } from '@athletic/core';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib';

const LAMP: Record<Readiness, string> = {
  green: 'bg-ready-good',
  orange: 'bg-ready-mid',
  red: 'bg-ready-low',
};

/**
 * The lights as a small lamp in the workout header (SPEC app-v2 W1): lit in the colour chosen,
 * an empty ring until then. The tap opens the three lamps.
 */
export function ReadinessButton({
  value,
  onClick,
}: {
  value: Readiness | null;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-label={
        value
          ? t('notebook.readinessIs', { value: t(`today.ready.${value}`) })
          : t('notebook.readinessNone')
      }
      className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-pill bg-surface-sunken hover:shadow-[inset_0_0_0_1px_var(--line)]"
    >
      <span
        aria-hidden
        className={cn(
          'block size-5 rounded-pill',
          value ? LAMP[value] : 'shadow-[inset_0_0_0_2px_var(--line-strong)]',
        )}
      />
    </button>
  );
}
