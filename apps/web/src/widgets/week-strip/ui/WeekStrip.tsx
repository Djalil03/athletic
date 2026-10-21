import { Ban, Check } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { WeekSessionDto } from '@/shared/api';
import { cn } from '@/shared/lib';

interface Props {
  /** The sessions of the week in template order (GET /me/today → week.items). */
  items: readonly WeekSessionDto[];
  /** The one "Начать" opens: week.next by default, or the one tapped. */
  selected: string | null;
  onSelect: (sessionId: string) => void;
  /** A done session: open it where it is recorded (the feed). */
  onOpenDone: (sessionId: string) => void;
}

const pill =
  'flex min-h-12 shrink-0 snap-start items-center gap-2 rounded-pill px-4 text-left whitespace-nowrap';

/**
 * The week of the block as a row of pills (task 019): done ones ticked, skipped ones crossed
 * out, the rest to do in any order; the selected one is outlined. On a phone the row scrolls
 * sideways and keeps the selected pill in view.
 */
export function WeekStrip({ items, selected, onSelect, onOpenDone }: Props) {
  const { t } = useTranslation();
  const chosen = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Optional: not every environment has it (jsdom).
    chosen.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [selected]);

  return (
    <nav aria-label={t('week.strip')} className="-mx-4 sm:mx-0">
      {/* relative: anything positioned inside stays in the scrolled row, not widening the page. */}
      <ul className="relative m-0 flex list-none snap-x scroll-px-4 gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
        {items.map((item) => (
          <li key={item.sessionId} className="flex">
            {item.status === 'done' ? (
              <button
                type="button"
                onClick={() => onOpenDone(item.sessionId)}
                aria-label={t('week.openDone', { name: item.name })}
                className={cn(pill, 'cursor-pointer bg-surface-sunken text-ink')}
              >
                <Check size={18} strokeWidth={2.4} aria-hidden className="text-success" />
                <span className="label">{item.name}</span>
              </button>
            ) : item.status === 'skipped' ? (
              <span className={cn(pill, 'text-ink-muted shadow-[inset_0_0_0_1px_var(--line)]')}>
                <Ban size={18} strokeWidth={2.2} aria-hidden />
                <span className="label line-through">{item.name}</span>
                <span className="caption">{t('week.skipped')}</span>
              </span>
            ) : (
              <button
                ref={item.sessionId === selected ? chosen : undefined}
                type="button"
                aria-pressed={item.sessionId === selected}
                aria-label={`${item.name}, ${t('week.todo')}`}
                onClick={() => onSelect(item.sessionId)}
                className={cn(
                  pill,
                  'cursor-pointer bg-surface text-ink shadow-sm',
                  item.sessionId === selected && 'shadow-[inset_0_0_0_2px_var(--primary)]',
                )}
              >
                <span className="label">{item.name}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
