import { useId, type InputHTMLAttributes } from 'react';
import { cn } from '../lib/cn';

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
  /** Unit after the value ("кг"). */
  suffix?: string;
  /**
   * Decimal number: the decimal keyboard on phones, comma and dot both accepted (parse with
   * parseDecimal from shared/lib).
   */
  numeric?: boolean;
}

export function TextField({
  label,
  hint,
  error,
  suffix,
  numeric = false,
  className,
  id: idProp,
  ...props
}: TextFieldProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const note = error ?? hint;
  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <label htmlFor={id} className="label text-ink-muted">
        {label}
      </label>
      <div
        className={cn(
          'flex h-13 items-center gap-2 rounded-md bg-surface-sunken px-4 transition-shadow duration-(--duration-fast)',
          error
            ? 'shadow-[inset_0_0_0_2px_var(--danger)]'
            : 'shadow-[inset_0_0_0_1px_var(--line-strong)] focus-within:shadow-[inset_0_0_0_2px_var(--focus)]',
        )}
      >
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          inputMode={numeric ? 'decimal' : props.inputMode}
          autoComplete={numeric ? 'off' : props.autoComplete}
          // The box shows focus (inset ring), so the input's own outline is off.
          className="body min-w-0 flex-1 bg-transparent text-ink outline-none focus-visible:outline-none placeholder:text-ink-muted"
          {...props}
        />
        {suffix && <span className="body-sm text-ink-muted">{suffix}</span>}
      </div>
      {note && (
        <p
          id={`${id}-note`}
          className={cn('m-0 text-[13px] leading-[18px]', error ? 'text-danger' : 'text-ink-muted')}
        >
          {note}
        </p>
      )}
    </div>
  );
}
