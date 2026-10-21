import type { ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { useId } from 'react';

const control =
  'rounded-xl bg-surface px-4 text-ink border border-line placeholder:text-ink-muted focus:border-ink focus:outline-none aria-[invalid=true]:border-danger';

export function FieldError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="text-xs text-danger">{children}</p>;
}

export function TextArea({
  label,
  error,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm text-ink-muted">
        {label}
      </label>
      <textarea
        id={id}
        rows={4}
        aria-invalid={error ? true : undefined}
        className={`${control} py-3 leading-relaxed`}
        {...props}
      />
      <FieldError>{error}</FieldError>
    </div>
  );
}

export function SelectField({
  label,
  error,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm text-ink-muted">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        className={`${control} h-12 min-w-0`}
        {...props}
      >
        {children}
      </select>
      <FieldError>{error}</FieldError>
    </div>
  );
}

/** On/off switch with its label on the left. */
export function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-surface px-4 py-3 has-focus-visible:outline-2 has-focus-visible:outline-focus">
      <span className="flex flex-col">
        <span>{label}</span>
        {hint && <span className="text-xs text-ink-muted">{hint}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="relative h-7 w-12 shrink-0 rounded-full bg-line-strong transition-colors peer-checked:bg-success after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-primary after:transition-transform peer-checked:after:translate-x-5 motion-reduce:transition-none motion-reduce:after:transition-none"
      />
    </label>
  );
}

export interface ChipOption<T extends string> {
  value: T;
  label: string;
}

/** Multi-select as toggle chips, optionally in named groups. */
export function ChipSelect<T extends string>({
  label,
  groups,
  value,
  onChange,
  error,
}: {
  label: string;
  groups: { label?: string; options: ChipOption<T>[] }[];
  value: readonly T[];
  onChange: (value: T[]) => void;
  error?: string;
}) {
  const toggle = (v: T) =>
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm text-ink-muted">{label}</legend>
      {groups.map((g, i) => (
        <div key={g.label ?? i} className="flex flex-col gap-1.5">
          {g.label && <p className="text-xs text-ink-muted">{g.label}</p>}
          <div className="flex flex-wrap gap-1.5">
            {g.options.map((o) => {
              const on = value.includes(o.value);
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(o.value)}
                  className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                    on
                      ? 'border-ink bg-primary text-on-primary'
                      : 'border-line text-ink-muted hover:border-line-strong hover:text-ink'
                  }`}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <FieldError>{error}</FieldError>
    </fieldset>
  );
}

export interface TabItem<T extends string> {
  value: T;
  label: string;
  /** Small dot after the label: an error inside, or something missing (e.g. no translation). */
  mark?: 'error' | 'missing';
  markLabel?: string;
}

/** Segmented tabs (languages of a field, variants of a rule). */
export function Tabs<T extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex flex-wrap gap-1 rounded-xl bg-surface-sunken p-1"
    >
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.value)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors ${
              selected ? 'bg-surface-sunken text-ink' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {item.label}
            {item.mark && (
              <span
                title={item.markLabel}
                className={`block size-1.5 rounded-full ${
                  item.mark === 'error' ? 'bg-danger' : 'border border-line-strong'
                }`}
              >
                <span className="sr-only">{item.markLabel}</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
