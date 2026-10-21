import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { useId } from 'react';

export function Button({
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

export function Field({
  label,
  hint,
  error,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm text-dust">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        aria-invalid={error ? true : undefined}
        className="h-12 rounded-xl bg-mat px-4 text-chalk border border-rail placeholder:text-dust/60 focus:border-chalk focus:outline-none"
        {...props}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-dust">
          {hint}
        </p>
      )}
      {error && <p className="text-xs text-plate-red">{error}</p>}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-plate-red/50 bg-plate-red/10 px-4 py-3 text-sm text-chalk"
    >
      {children}
    </p>
  );
}

export function Spinner() {
  return (
    <div className="flex justify-center py-16" aria-busy="true">
      <span className="size-8 animate-spin rounded-full border-2 border-rail border-t-chalk" />
    </div>
  );
}
