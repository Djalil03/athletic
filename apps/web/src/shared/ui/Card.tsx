import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '../lib/cn';

export const cardVariants = cva('rounded-xl p-4 sm:p-5', {
  variants: {
    tone: {
      /** A card on the page background. */
      flat: 'bg-surface shadow-sm',
      /** The active card (the exercise being done, the result). */
      raised: 'bg-surface-raised shadow-md',
      /** Panels over scrolling content (action bar, bottom navigation). */
      glass:
        'bg-glass shadow-lg [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)]',
    },
  },
  defaultVariants: { tone: 'flat' },
});

export interface CardProps
  extends HTMLAttributes<HTMLDivElement>, VariantProps<typeof cardVariants> {}

export function Card({ tone, className, ...props }: CardProps) {
  return <div className={cn(cardVariants({ tone }), className)} {...props} />;
}
