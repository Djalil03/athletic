import { ChevronDown, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib';

const chip =
  'label inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-pill px-4 text-[14px] transition-colors duration-(--duration-fast)';
const off = 'bg-surface text-ink shadow-[inset_0_0_0_1px_var(--line)] hover:bg-surface-sunken';
const on = 'bg-primary text-on-primary';

/** A filter switch ("Мой зал") or a value to pick in a panel: pressed or not. */
export function ToggleChip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(chip, pressed ? on : off)}
    >
      {children}
    </button>
  );
}

/** Opens its panel of values under the row ("Мышцы ▾"). */
export function PanelChip({
  expanded,
  controls,
  count,
  onClick,
  children,
}: {
  expanded: boolean;
  controls: string;
  /** Chosen values in the panel. */
  count: number;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={onClick}
      className={cn(chip, count > 0 || expanded ? on : off)}
    >
      {children}
      {count > 0 && <span className="tabular-nums">· {count}</span>}
      <ChevronDown
        size={16}
        strokeWidth={2.4}
        aria-hidden
        className={cn('transition-transform duration-(--duration-fast)', expanded && 'rotate-180')}
      />
    </button>
  );
}

/** A chosen filter with its "×". */
export function RemovableChip({
  label,
  removeLabel,
  onRemove,
}: {
  label: string;
  removeLabel: string;
  onRemove: () => void;
}) {
  return (
    <span className="label inline-flex h-8 items-center gap-1 rounded-pill bg-surface-sunken pr-1 pl-3 text-[13px] text-ink">
      {label}
      <button
        type="button"
        aria-label={removeLabel}
        onClick={onRemove}
        className="grid size-7 cursor-pointer place-items-center rounded-pill text-ink-muted hover:bg-surface hover:text-ink"
      >
        <X size={14} strokeWidth={2.4} aria-hidden />
      </button>
    </span>
  );
}
