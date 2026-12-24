import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../lib/cn';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-pill font-semibold tracking-[-0.005em] transition-[transform,box-shadow,background-color,color] duration-(--duration-fast) ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 select-none',
  {
    variants: {
      variant: {
        /** The one main action of a screen (solid ink). */
        primary: 'bg-primary text-on-primary shadow-md hover:-translate-y-px hover:shadow-lg',
        secondary:
          'bg-surface-sunken text-ink shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_1px_var(--line-strong)]',
        ghost: 'bg-transparent text-ink-muted hover:bg-surface-sunken hover:text-ink',
        /** Achievement moments only (new record, "Done" on the result screen). */
        accent: 'bg-accent text-on-accent shadow-glow hover:-translate-y-px',
      },
      size: {
        md: 'h-11 px-5 text-[15px] leading-5',
        lg: 'h-14 px-8 text-base leading-5',
      },
      block: { true: 'w-full' },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Render the child (a router Link) with the button's look. */
  asChild?: boolean;
  /** While true the button is disabled and shows `loadingText`. */
  loading?: boolean;
  loadingText?: string;
}

export function Button({
  variant,
  size,
  block,
  asChild = false,
  loading = false,
  loadingText,
  className,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';
  // A button in a form submits it only when it says so: `type="submit"` (task 063).
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, block }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...(asChild ? {} : { type: 'button' as const })}
      {...props}
    >
      {loading && loadingText ? loadingText : children}
    </Comp>
  );
}
