import { cn } from '../lib/cn';

const SOURCES = {
  mark: { light: '/brand/athletic-mark.svg', dark: '/brand/athletic-mark-inverse.svg' },
  wordmark: { light: '/brand/athletic-wordmark.svg', dark: '/brand/athletic-wordmark-inverse.svg' },
};

/**
 * The brand from public/brand, never recoloured: the mark (28px, the header) or the wordmark
 * (20px high, sign-in). The inverse file is shown in the dark theme.
 */
export function Logo({
  variant = 'mark',
  className,
}: {
  variant?: 'mark' | 'wordmark';
  className?: string;
}) {
  const size = variant === 'mark' ? 'size-7' : 'h-5 w-auto';
  return (
    <span className={cn('inline-flex shrink-0', className)}>
      <img src={SOURCES[variant].light} alt="Athletic" className={cn(size, 'dark:hidden')} />
      <img src={SOURCES[variant].dark} alt="Athletic" className={cn(size, 'hidden dark:block')} />
    </span>
  );
}
