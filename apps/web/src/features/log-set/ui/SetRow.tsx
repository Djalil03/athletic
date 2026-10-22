import { Check, Minus, Plus } from 'lucide-react';
import { useId, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Phase } from '@/entities/cycle';
import type { SetEntry } from '@/entities/workout';
import { currentLocale } from '@/shared/i18n';
import { cn, formatKg, parseDecimal } from '@/shared/lib';
import { IconButton, Stepper } from '@/shared/ui';

/** The weight buttons move by the plate step; the field takes anything the API accepts. */
const LOAD_STEP = 1.25;
const LOAD_MAX = 1000;

interface Props {
  index: number;
  set: SetEntry;
  /** The current week's phase colours the done disc. */
  phase: Phase;
  /** The prescribed weight (added weight for pull-ups and dips): "below plan" under a lighter set. */
  planned?: number | null;
  /** The weight was just lowered from the hint: it slides in once. */
  lowered?: boolean;
  /** A pale line under the set: "в прошлый раз 22,5 × 7" (task 020). */
  hint?: string | null;
  /** Under the set, e.g. the rest clock after the last ticked one. */
  footer?: ReactNode;
  /** The tick, when the owner decides what it does (the notebook fills last time, times rest). */
  onToggle?: () => void;
  /** Without the done disc: correcting a saved workout, every set of it was done (task 022). */
  checkable?: boolean;
  /** The weight is to be picked (task 036): the set cannot be ticked without one. */
  requireLoad?: boolean;
  /**
   * Gets an updater, not a new value: the owner applies it with a functional setState, so quick
   * taps on several sets in a row are never lost to a stale copy.
   */
  onChange: (update: (set: SetEntry) => SetEntry) => void;
}

/**
 * One set: weight − field + (comma or point), reps − / +, and the done disc that fills with the
 * phase. Any weight and reps within bounds, no confirmation: the body decides, not the plan.
 */
export function SetRow({
  index,
  set,
  phase,
  planned = null,
  lowered = false,
  hint = null,
  footer,
  onToggle,
  checkable = true,
  requireLoad = false,
  onChange,
}: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const name = t('today.set', { n: index + 1 });
  const belowId = useId();
  const typed = set.load.trim() === '' ? null : parseDecimal(set.load);
  const below = planned !== null && typed !== null && !Number.isNaN(typed) && typed < planned;
  const noLoad = requireLoad && !set.done && (typed === null || Number.isNaN(typed));

  const stepLoad = (delta: number) =>
    onChange((s) => {
      const now = s.load.trim() === '' ? (planned ?? 0) : parseDecimal(s.load);
      const base = Number.isNaN(now) ? (planned ?? 0) : now;
      // Back onto the plate grid first, so 21,3 + 1,25 gives 22,5 and not 22,55.
      const next = Math.round((base + delta) / LOAD_STEP) * LOAD_STEP;
      return { ...s, load: formatKg(Math.min(LOAD_MAX, Math.max(0, next)), locale) };
    });

  return (
    <li
      style={{ '--set-phase': `var(--phase-${phase})` } as CSSProperties}
      className="@container flex flex-col gap-1 rounded-lg bg-surface-sunken py-2 pr-2 pl-3"
    >
      <div className="flex items-center gap-2">
        <span className="numeral-md w-[1.4em] shrink-0 text-base text-ink-muted" aria-hidden>
          {index + 1}
        </span>
        {/* On a phone the weight and the reps stack; on a wider card they share the line. */}
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2 @md:flex-row @md:items-center">
          <div className="flex flex-col items-center gap-0.5">
            <div
              className="flex items-center gap-1"
              role="group"
              aria-label={`${name}, ${t('today.kg')}`}
            >
              <IconButton
                variant="raised"
                aria-label={t('today.lessLoad')}
                onClick={() => stepLoad(-LOAD_STEP)}
                disabled={typed !== null && typed <= 0}
              >
                <Minus size={18} strokeWidth={2.4} aria-hidden />
              </IconButton>
              <input
                inputMode="decimal"
                autoComplete="off"
                value={set.load}
                onChange={(e) => {
                  const load = e.target.value;
                  onChange((s) => ({ ...s, load }));
                }}
                aria-label={`${name}, ${t('today.kg')}`}
                aria-describedby={below ? belowId : undefined}
                className={cn(
                  'numeral-md h-11 w-[4.6em] rounded-md bg-surface px-2 text-center text-lg text-ink shadow-sm',
                  lowered && 'motion-safe:animate-[load-drop_var(--duration-base)_ease-out]',
                )}
              />
              <IconButton
                variant="raised"
                aria-label={t('today.moreLoad')}
                onClick={() => stepLoad(LOAD_STEP)}
                disabled={typed !== null && typed >= LOAD_MAX}
              >
                <Plus size={18} strokeWidth={2.4} aria-hidden />
              </IconButton>
              {/* Units tell the two − / + rows apart at a glance; the controls are named already. */}
              <span className="caption text-ink-muted" aria-hidden>
                {t('today.kg')}
              </span>
            </div>
            {/* Not an error, so not red: just so the log reads right afterwards. */}
            {below && (
              <span id={belowId} className="caption text-ink-muted">
                {t('today.belowPlan')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 @md:ml-auto">
            <Stepper
              value={set.reps}
              onChange={(reps) => onChange((s) => ({ ...s, reps }))}
              min={0}
              max={50}
              label={t('today.setReps', { n: index + 1 })}
              decreaseLabel={t('today.lessReps')}
              increaseLabel={t('today.moreReps')}
            />
            <span className="caption text-ink-muted" aria-hidden>
              {t('today.reps')}
            </span>
          </div>
        </div>
        {checkable && (
          <button
            type="button"
            role="checkbox"
            aria-checked={set.done}
            aria-label={name}
            disabled={noLoad}
            onClick={onToggle ?? (() => onChange((s) => ({ ...s, done: !s.done })))}
            className={cn(
              'grid size-12 shrink-0 cursor-pointer place-items-center rounded-pill disabled:cursor-not-allowed disabled:opacity-40 shadow-[inset_0_0_0_2.5px_var(--set-phase)] transition-colors duration-(--duration-fast)',
              set.done
                ? 'scale-[1.06] bg-(--set-phase) text-on-accent motion-safe:animate-[set-spring_var(--duration-base)_cubic-bezier(0.3,1.6,0.5,1)]'
                : 'text-transparent',
            )}
          >
            <Check size={22} strokeWidth={2.4} aria-hidden />
          </button>
        )}
      </div>
      {(hint || footer) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-[calc(1.4em+0.5rem)]">
          {hint && <span className="caption text-ink-muted">{hint}</span>}
          {footer}
        </div>
      )}
    </li>
  );
}
