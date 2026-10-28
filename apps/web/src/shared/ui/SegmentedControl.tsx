import { RadioGroup } from 'radix-ui';
import type { CSSProperties } from 'react';
import { cn } from '../lib/cn';

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  hint?: string;
  /** Shown but not chosen yet (a mode still to come). */
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible name of the group. */
  label: string;
  className?: string;
}

/**
 * One of a few options with a sliding thumb. A radio group underneath: arrow keys move the choice,
 * Tab enters and leaves the group.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: SegmentedControlProps<T>) {
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={(v) => onChange(v as T)}
      aria-label={label}
      orientation="horizontal"
      loop
      className={cn(
        'relative grid rounded-lg bg-surface-sunken p-1 shadow-[inset_0_0_0_1px_var(--line)]',
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${String(options.length)}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden
        className="absolute top-1 bottom-1 left-1 rounded-md bg-surface-raised shadow-md transition-transform duration-(--duration-base) ease-[cubic-bezier(0.3,0.7,0.2,1)]"
        style={
          {
            width: `calc((100% - 8px) / ${String(options.length)})`,
            transform: `translateX(calc(100% * ${String(index)}))`,
          } satisfies CSSProperties
        }
      />
      {options.map((o) => (
        <RadioGroup.Item
          key={o.value}
          value={o.value}
          disabled={o.disabled}
          className="relative flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md px-3 py-2 text-ink-muted transition-colors duration-(--duration-fast) data-[state=checked]:text-ink data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50"
        >
          <span className="label">{o.label}</span>
          {o.hint && <span className="caption text-ink-muted">{o.hint}</span>}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
