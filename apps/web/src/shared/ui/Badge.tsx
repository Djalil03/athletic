import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

const badgeVariants = cva(
  'inline-flex h-7 items-center gap-1.5 rounded-pill px-3 text-[13px] leading-4 font-semibold',
  {
    variants: {
      tone: {
        neutral: 'bg-surface-sunken text-ink',
        accent: 'bg-accent-soft text-accent-ink',
        accumulation: 'bg-surface-sunken text-ink [--dot:var(--phase-accumulation)]',
        intensification: 'bg-surface-sunken text-ink [--dot:var(--phase-intensification)]',
        realization: 'bg-surface-sunken text-ink [--dot:var(--phase-realization)]',
        deload: 'bg-surface-sunken text-ink [--dot:var(--phase-deload)]',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>['tone']>;

/** A short label; phase tones get a coloured dot (the colour is never the only signal). */
export function Badge({
  tone = 'neutral',
  dot = tone !== 'neutral' && tone !== 'accent',
  className,
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={cn(badgeVariants({ tone }), className)}>
      {dot && <span aria-hidden className="size-2 rounded-pill bg-[var(--dot,currentColor)]" />}
      {children}
    </span>
  );
}
