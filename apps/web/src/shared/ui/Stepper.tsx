import { Minus, Plus } from 'lucide-react';
import { IconButton } from './IconButton';

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** What is being counted, for screen readers ("Подход 1, повторения"). */
  label: string;
  decreaseLabel: string;
  increaseLabel: string;
}

/** − value +, clamped to [min, max]. */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  label,
  decreaseLabel,
  increaseLabel,
}: StepperProps) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, v)));
  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label={label}>
      <IconButton
        variant="raised"
        aria-label={decreaseLabel}
        onClick={() => set(value - step)}
        disabled={value <= min}
      >
        <Minus size={18} strokeWidth={2.4} aria-hidden />
      </IconButton>
      <span className="numeral-md min-w-[2ch] text-center tabular-nums" aria-live="polite">
        {value}
      </span>
      <IconButton
        variant="raised"
        aria-label={increaseLabel}
        onClick={() => set(value + step)}
        disabled={value >= max}
      >
        <Plus size={18} strokeWidth={2.4} aria-hidden />
      </IconButton>
    </div>
  );
}
