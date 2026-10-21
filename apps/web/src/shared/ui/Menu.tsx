import { Check } from 'lucide-react';
import { DropdownMenu as M } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

/** A dropdown menu (the profile menu: theme, language, sign out). Radix DropdownMenu underneath. */
export function Menu({
  trigger,
  children,
  align = 'end',
}: {
  /** One focusable element, e.g. an IconButton with an aria-label. */
  trigger: ReactNode;
  children: ReactNode;
  align?: 'start' | 'end';
}) {
  return (
    <M.Root>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal>
        <M.Content
          align={align}
          sideOffset={8}
          className="z-50 min-w-56 rounded-lg bg-surface-raised p-1 shadow-lg motion-safe:animate-[fade-in_var(--duration-fast)_ease-out]"
        >
          {children}
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}

const item =
  'body flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 text-ink outline-none select-none data-[highlighted]:bg-surface-sunken data-[disabled]:opacity-45';

export function MenuItem({
  onSelect,
  icon,
  children,
  className,
}: {
  onSelect: () => void;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <M.Item onSelect={onSelect} className={cn(item, className)}>
      {icon && <span className="text-ink-muted">{icon}</span>}
      {children}
    </M.Item>
  );
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <M.Label className="caption px-3 pt-2 pb-1 text-ink-muted">{children}</M.Label>;
}

export function MenuSeparator() {
  return <M.Separator className="my-1 h-px bg-line" />;
}

/** One of several (theme, language); the chosen item shows a check. */
export function MenuRadioGroup<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; icon?: ReactNode }[];
}) {
  return (
    <M.Group>
      <MenuLabel>{label}</MenuLabel>
      <M.RadioGroup value={value} onValueChange={(v) => onChange(v as T)}>
        {options.map((o) => (
          <M.RadioItem key={o.value} value={o.value} className={item}>
            {o.icon && <span className="text-ink-muted">{o.icon}</span>}
            <span className="flex-1">{o.label}</span>
            <M.ItemIndicator>
              <Check size={18} strokeWidth={2.4} aria-hidden />
            </M.ItemIndicator>
          </M.RadioItem>
        ))}
      </M.RadioGroup>
    </M.Group>
  );
}

/** An on / off setting in a menu (the rest timer); a check when on. */
export function MenuCheckboxItem({
  checked,
  onChange,
  icon,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <M.CheckboxItem
      checked={checked}
      onCheckedChange={(v) => onChange(v === true)}
      // Stays open: a setting is toggled and checked, not chosen and gone.
      onSelect={(e) => e.preventDefault()}
      className={item}
    >
      {icon && <span className="text-ink-muted">{icon}</span>}
      <span className="flex-1">{children}</span>
      <M.ItemIndicator>
        <Check size={18} strokeWidth={2.4} aria-hidden />
      </M.ItemIndicator>
    </M.CheckboxItem>
  );
}
