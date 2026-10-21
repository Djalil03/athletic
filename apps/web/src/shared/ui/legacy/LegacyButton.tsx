import type { ButtonHTMLAttributes } from 'react';

export function LegacyButton({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'quiet' }) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-full px-6 h-13 text-base font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
  const look =
    variant === 'primary'
      ? 'bg-chalk text-floor hover:bg-white active:bg-dust'
      : 'bg-transparent text-chalk border border-rail hover:border-dust';
  return <button className={`${base} ${look} ${className}`} {...props} />;
}
