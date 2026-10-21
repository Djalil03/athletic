import { Check, ChevronDown } from 'lucide-react';
import { Select as S } from 'radix-ui';
import { useId } from 'react';
import { cn } from '../lib/cn';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

export interface SelectProps<T extends string> {
  label: string;
  /** Visually hidden label (the context already says it). */
  hideLabel?: boolean;
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  error?: string;
  className?: string;
}

/** A list to pick one from (e.g. the exercise of an "of choice" slot). Radix Select underneath. */
export function Select<T extends string>({
  label,
  hideLabel = false,
  value,
  onChange,
  options,
  placeholder,
  error,
  className,
}: SelectProps<T>) {
  const id = useId();
  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <label id={`${id}-label`} className={hideLabel ? 'sr-only' : 'label text-ink-muted'}>
        {label}
      </label>
      <S.Root value={value} onValueChange={(v) => onChange(v as T)}>
        <S.Trigger
          aria-labelledby={`${id}-label`}
          aria-invalid={error ? true : undefined}
          className={cn(
            'body flex h-12 min-w-0 items-center justify-between gap-2 rounded-md bg-surface-sunken px-4 text-left text-ink',
            error
              ? 'shadow-[inset_0_0_0_2px_var(--danger)]'
              : 'shadow-[inset_0_0_0_1px_var(--line-strong)]',
          )}
        >
          <span className="truncate">
            <S.Value placeholder={placeholder} />
          </span>
          <S.Icon>
            <ChevronDown size={20} strokeWidth={2.2} className="text-ink-muted" aria-hidden />
          </S.Icon>
        </S.Trigger>
        <S.Portal>
          <S.Content
            position="popper"
            sideOffset={6}
            className="z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-hidden rounded-lg bg-surface-raised p-1 shadow-lg"
          >
            <S.Viewport>
              {options.map((o) => (
                <S.Item
                  key={o.value}
                  value={o.value}
                  className="body flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md px-3 text-ink outline-none select-none data-[highlighted]:bg-surface-sunken"
                >
                  <S.ItemText>{o.label}</S.ItemText>
                  <S.ItemIndicator>
                    <Check size={18} strokeWidth={2.4} aria-hidden />
                  </S.ItemIndicator>
                </S.Item>
              ))}
            </S.Viewport>
          </S.Content>
        </S.Portal>
      </S.Root>
      {error && <p className="m-0 text-[13px] leading-[18px] text-danger">{error}</p>}
    </div>
  );
}
