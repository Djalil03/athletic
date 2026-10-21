import type { InputHTMLAttributes } from 'react';
import { useId } from 'react';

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
