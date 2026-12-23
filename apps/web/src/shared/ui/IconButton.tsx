import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes, Ref } from 'react';
import { cn } from '../lib/cn';

const iconButtonVariants = cva(
  'inline-grid size-10 shrink-0 place-items-center rounded-pill transition-[transform,background-color,color] duration-(--duration-fast) active:scale-90 disabled:pointer-events-none disabled:opacity-35',
  {
    variants: {
      variant: {
        raised: 'bg-surface text-ink shadow-sm',
        secondary: 'bg-surface-sunken text-ink hover:shadow-[inset_0_0_0_1px_var(--line)]',
        ghost: 'text-ink-muted hover:bg-surface-sunken hover:text-ink',
      },
    },
    defaultVariants: { variant: 'ghost' },
  },
);

export interface IconButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof iconButtonVariants> {
  /** Required: an icon alone says nothing to a screen reader. */
  'aria-label': string;
  /** React 19: a ref is an ordinary prop. */
  ref?: Ref<HTMLButtonElement>;
}

/** A round 40px button holding one lucide icon. */
export function IconButton({ variant, className, type = 'button', ...props }: IconButtonProps) {
  return (
    <button type={type} className={cn(iconButtonVariants({ variant }), className)} {...props} />
  );
}
