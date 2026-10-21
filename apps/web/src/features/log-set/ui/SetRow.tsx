import { Check } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { Phase } from '@/entities/cycle';
import type { SetEntry } from '@/entities/workout';
import { cn } from '@/shared/lib';
import { Stepper } from '@/shared/ui';

interface Props {
  index: number;
  set: SetEntry;
  /** The current week's phase colours the done disc. */
  phase: Phase;
  /**
   * Gets an updater, not a new value: the owner applies it with a functional setState, so quick
   * taps on several sets in a row are never lost to a stale copy.
   */
  onChange: (update: (set: SetEntry) => SetEntry) => void;
}

/** One set: weight (comma or point), reps − / +, and the done disc that fills with the phase. */
export function SetRow({ index, set, phase, onChange }: Props) {
  const { t } = useTranslation();
  const name = t('today.set', { n: index + 1 });
  return (
    <li
      style={{ '--set-phase': `var(--phase-${phase})` } as CSSProperties}
      className="flex items-center gap-2 rounded-lg bg-surface-sunken py-2 pr-2 pl-3"
    >
      <span className="numeral-md w-[1.4em] shrink-0 text-base text-ink-muted" aria-hidden>
        {index + 1}
      </span>
      <label className="flex min-w-0 items-baseline gap-1">
        <input
          inputMode="decimal"
          autoComplete="off"
          value={set.load}
          onChange={(e) => {
            const load = e.target.value;
            onChange((s) => ({ ...s, load }));
          }}
          aria-label={`${name}, ${t('today.kg')}`}
          className="numeral-md h-11 w-[4.6em] rounded-md bg-surface px-2 text-center text-lg text-ink shadow-sm"
        />
        <span className="sr-only">{t('today.kg')}</span>
      </label>
      <div className="ml-auto">
        <Stepper
          value={set.reps}
          onChange={(reps) => onChange((s) => ({ ...s, reps }))}
          min={0}
          max={50}
          label={t('today.setReps', { n: index + 1 })}
          decreaseLabel={t('today.lessReps')}
          increaseLabel={t('today.moreReps')}
        />
      </div>
      <button
        type="button"
        role="checkbox"
        aria-checked={set.done}
        aria-label={name}
        onClick={() => onChange((s) => ({ ...s, done: !s.done }))}
        className={cn(
          'grid size-12 shrink-0 cursor-pointer place-items-center rounded-pill shadow-[inset_0_0_0_2.5px_var(--set-phase)] transition-colors duration-(--duration-fast)',
          set.done
            ? 'scale-[1.06] bg-(--set-phase) text-on-accent motion-safe:animate-[set-spring_var(--duration-base)_cubic-bezier(0.3,1.6,0.5,1)]'
            : 'text-transparent',
        )}
      >
        <Check size={22} strokeWidth={2.4} aria-hidden />
      </button>
    </li>
  );
}
