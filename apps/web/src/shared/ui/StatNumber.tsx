import { cva } from 'class-variance-authority';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { cn } from '../lib/cn';

const valueVariants = cva('font-numeral tabular-nums', {
  variants: {
    size: { xl: 'numeral-xl', lg: 'numeral-lg' },
    tone: {
      ink: 'text-ink',
      accent: 'text-accent-ink',
      accumulation: 'text-phase-accumulation',
      intensification: 'text-phase-intensification',
      realization: 'text-phase-realization',
      deload: 'text-phase-deload',
    },
  },
  defaultVariants: { size: 'lg', tone: 'ink' },
});

export type StatTone =
  'ink' | 'accent' | 'accumulation' | 'intensification' | 'realization' | 'deload';

export interface StatNumberProps {
  value: string;
  unit?: string;
  /** What the number is ("Отягощение", "1ПМ, турник"). */
  label: string;
  /** Change with its direction; the arrow and the sign say it, not only the colour. */
  delta?: { value: string; direction: 'up' | 'down' | 'flat'; label?: string };
  tone?: StatTone;
  size?: 'xl' | 'lg';
  className?: string;
}

export function StatNumber({ value, unit, label, delta, tone, size, className }: StatNumberProps) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <span className="caption text-ink-muted">{label}</span>
      <span className="flex items-baseline gap-1">
        <span className={valueVariants({ size, tone })}>{value}</span>
        {unit && <span className="text-base font-semibold text-ink-muted">{unit}</span>}
      </span>
      {delta && (
        // Text stays ink: success / phase colours promise 3:1 (marks), not 4.5:1 (small text).
        // The arrow carries the colour; the sign and the arrow carry the meaning.
        <span
          className={cn(
            'inline-flex items-center gap-0.5 self-start rounded-pill bg-surface-sunken px-2 py-0.5 text-[13px] font-semibold',
            delta.direction === 'flat' ? 'text-ink-muted' : 'text-ink',
          )}
        >
          {delta.direction === 'up' && (
            <ArrowUp size={14} strokeWidth={2.4} className="text-success" aria-hidden />
          )}
          {delta.direction === 'down' && (
            <ArrowDown size={14} strokeWidth={2.4} className="text-danger" aria-hidden />
          )}
          {delta.value}
          {/* A margin, not a space: leading spaces collapse inside the inline-flex pill. */}
          {delta.label && <span className="ml-1 font-medium">{delta.label}</span>}
        </span>
      )}
    </div>
  );
}
