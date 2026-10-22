import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { IconButton } from './IconButton';

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  closeLabel: string;
  children: ReactNode;
  /** Content under the body, e.g. the action buttons. */
  footer?: ReactNode;
  /** full: the whole screen on phones, a large dialog from 640px (the exercise picker, 026). */
  size?: 'auto' | 'full';
  /** Where focus goes on open (Radix); e.g. keep it off the search field until asked. */
  onOpenAutoFocus?: (event: Event) => void;
}

/**
 * A bottom sheet on phones, a centred dialog from 640px. Radix Dialog underneath: focus is
 * trapped, Esc and the backdrop close it, focus returns to the trigger.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  closeLabel,
  children,
  footer,
  size = 'auto',
  onOpenAutoFocus,
}: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-bg/70 motion-safe:animate-[fade-in_var(--duration-base)_ease-out]" />
        <Dialog.Content
          onOpenAutoFocus={onOpenAutoFocus}
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col gap-4 rounded-t-xl bg-surface-raised p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lg',
            'sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:pb-5',
            size === 'full' &&
              'top-0 max-h-none rounded-none sm:h-[min(48rem,90dvh)] sm:max-h-[90dvh] sm:max-w-2xl',
            'motion-safe:animate-[sheet-in_var(--duration-base)_ease-out]',
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <Dialog.Title className="title m-0">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="body-sm m-0 text-ink-muted">
                  {description}
                </Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{title}</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <IconButton aria-label={closeLabel} variant="secondary">
                <X size={20} strokeWidth={2.4} aria-hidden />
              </IconButton>
            </Dialog.Close>
          </div>
          <div className="min-h-0 overflow-y-auto">{children}</div>
          {footer}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
