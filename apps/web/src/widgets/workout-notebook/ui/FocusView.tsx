import { lastTime as lastOf } from '@athletic/core';
import { ArrowUp, Check, ChevronRight } from 'lucide-react';
import { useRef, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Phase } from '@/entities/cycle';
import type { NotebookExercise } from '@/entities/workout';
import { ScrubNumber } from '@/features/edit-set';
import type { PlannedExerciseDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { cn, formatKg, parseDecimal } from '@/shared/lib';
import { Badge, Button, Card } from '@/shared/ui';
import { kgOf, planFor, planLine } from '../lib/plan';

/** A swipe: this far sideways, and clearly more sideways than up or down (W3). */
const SWIPE_PX = 60;
const SWIPE_RATIO = 1.5;

/** The set «Фокус» is on: the first one not ticked, or the last one when all are. */
export const focusSetOf = (item: NotebookExercise): number => {
  const i = item.sets.findIndex((s) => !s.done);
  return i < 0 ? item.sets.length - 1 : i;
};

interface Props {
  item: NotebookExercise;
  planned: PlannedExerciseDto | null;
  phase: Phase;
  /** A record so far (W8). */
  record: number | null;
  /** «дальше: …» — the exercise after this one; null at the end. */
  next: { item: NotebookExercise; planned: PlannedExerciseDto | null } | null;
  /** A big number dragged: steps of its field for the set. */
  onSteps: (index: number, field: 'load' | 'reps', steps: number) => void;
  onEdit: (index: number) => void;
  /** A warm-up set ticked or not (W6). */
  onTickWarmup: (index: number) => void;
  onTickAll: () => void;
  onReplace: () => void;
  onInfo: () => void;
  onNext: () => void;
  onPrev: () => void;
  /** Focuses the exercise of «дальше». */
  onGoNext: () => void;
  /** «⋯» of the exercise. */
  menu: ReactNode;
}

/**
 * «Фокус» (task 050, SPEC app-v2 W3): one exercise, one set at a time. The weight and reps large —
 * a tap opens the edit sheet, a drag moves them by a step; one line against last time; the sets
 * as a strip; «Всё по плану», «Заменить», «⋯»; «дальше: …». A sideways swipe goes to the next or
 * the previous exercise. «Сделал», ‹ and › are the owner's, in the panel at the bottom.
 */
export function FocusView({
  item,
  planned,
  phase,
  record,
  next,
  onSteps,
  onEdit,
  onTickWarmup,
  onTickAll,
  onReplace,
  onInfo,
  onNext,
  onPrev,
  onGoNext,
  menu,
}: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const plan = planFor(item, planned);
  const at = focusSetOf(item);
  const set = item.sets[at];
  const total = item.sets.length;
  const kg = (v: number) => kgOf(item, v, locale);
  const last = item.lastTime && set ? lastOf(item.lastTime.sets, at) : null;
  const load = set ? parseDecimal(set.load) : NaN;
  // «+21,25» is long for half a phone: a size down from five characters.
  const shown =
    !set || set.load.trim() === ''
      ? '—'
      : `${item.exercise.bodyweightLoaded ? '+' : ''}${set.load}`;
  const canTickAll =
    item.sets.some((s) => !s.done) &&
    !(plan?.pickWeight && item.sets.some((s) => !s.done && s.load.trim() === ''));

  // One line against last time (W3): up in weight, up in reps, the same, or what it was.
  const compare = (() => {
    if (!set || !last || Number.isNaN(load)) return null;
    if (load > last.load)
      return { up: true, text: t('focus.upKg', { kg: formatKg(load - last.load, locale) }) };
    if (load === last.load && set.reps > last.reps)
      return { up: true, text: t('focus.upReps', { n: set.reps - last.reps }) };
    if (load === last.load && set.reps === last.reps) return { up: false, text: t('focus.same') };
    return { up: false, text: t('focus.last', { w: kg(last.load), r: last.reps }) };
  })();

  return (
    <section
      aria-label={item.exercise.name}
      style={{ '--set-phase': `var(--phase-${phase})` } as CSSProperties}
      className="flex flex-col gap-4 motion-safe:animate-[fade-in_var(--duration-base)_ease-out]"
      onPointerDown={(e) => {
        // The big numbers drag up and down; that is not a swipe.
        if ((e.target as HTMLElement).closest('[data-scrub]')) return;
        swipe.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const from = swipe.current;
        swipe.current = null;
        if (!from) return;
        const dx = e.clientX - from.x;
        const dy = e.clientY - from.y;
        if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * SWIPE_RATIO) return;
        if (dx < 0) onNext();
        else onPrev();
      }}
      onPointerCancel={() => {
        swipe.current = null;
      }}
    >
      <header className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="heading m-0">{item.exercise.name}</h2>
          <p className="body-sm m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-muted">
            {planLine(item, planned, t, locale) && (
              <span>{planLine(item, planned, t, locale)}</span>
            )}
            <button
              type="button"
              onClick={onInfo}
              aria-haspopup="dialog"
              className="label inline-flex min-h-10 cursor-pointer items-center gap-0.5 text-ink"
            >
              {t('focus.how')}
              <ChevronRight size={16} strokeWidth={2.4} aria-hidden />
            </button>
          </p>
        </div>
        {menu}
      </header>

      {plan?.pickWeight && (
        <Card tone="flat" className="body-sm py-3">
          {t('notebook.pickWeight', { n: plan.pickWeight.targetReps })}
        </Card>
      )}

      {(item.warmup?.length ?? 0) > 0 && (
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label={t('notebook.warmup')}
        >
          <span className="label text-ink-muted">{t('notebook.warmup')}:</span>
          {(item.warmup ?? []).map((w, i) => (
            <button
              key={i}
              type="button"
              role="checkbox"
              aria-checked={w.done}
              aria-label={t('notebook.warmupSet', {
                n: i + 1,
                w: kg(parseDecimal(w.load) || 0),
                r: w.reps,
              })}
              onClick={() => onTickWarmup(i)}
              className={cn(
                'caption inline-flex h-10 cursor-pointer items-center gap-1 rounded-pill px-3 tabular-nums',
                w.done
                  ? 'bg-surface-sunken text-ink'
                  : 'text-ink-muted shadow-[inset_0_0_0_1.5px_var(--line-strong)]',
              )}
            >
              {w.done && <Check size={14} strokeWidth={2.6} aria-hidden />}
              {kg(parseDecimal(w.load) || 0)} × {w.reps}
            </button>
          ))}
        </div>
      )}

      {set ? (
        <Card tone="raised" className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="label text-ink-muted">
              {t('focus.setOf', { n: at + 1, m: total })}
            </span>
            {record !== null && <Badge tone="accent">{t('notebook.record')}</Badge>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <ScrubNumber
              label={t('focus.loadLabel', {
                n: at + 1,
                value: set.load.trim() === '' ? '—' : set.load,
              })}
              onSteps={(steps) => onSteps(at, 'load', steps)}
              onTap={() => onEdit(at)}
              className="flex flex-col items-center gap-1 rounded-lg bg-surface-sunken py-4"
            >
              <span className={cn('numeral-lg tabular-nums', shown.length > 4 && 'text-[30px]!')}>
                {shown}
              </span>
              <span className="caption text-ink-muted">
                {item.exercise.bodyweightLoaded ? t('notebook.colAdded') : t('today.kg')}
              </span>
            </ScrubNumber>
            <ScrubNumber
              label={t('focus.repsLabel', { n: at + 1, value: set.reps })}
              onSteps={(steps) => onSteps(at, 'reps', steps)}
              onTap={() => onEdit(at)}
              className="flex flex-col items-center gap-1 rounded-lg bg-surface-sunken py-4"
            >
              <span className="numeral-lg tabular-nums">{set.reps}</span>
              <span className="caption text-ink-muted">{t('notebook.colReps')}</span>
            </ScrubNumber>
          </div>
          {compare && (
            <p className="body-sm m-0 flex items-center gap-1.5 text-ink">
              {/* The colour is on the arrow; the text stays ink (contrast). */}
              {compare.up && (
                <ArrowUp size={16} strokeWidth={2.6} aria-hidden className="text-success" />
              )}
              {compare.text}
            </p>
          )}
          <ol className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label={t('focus.sets')}>
            {item.sets.map((s, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => onEdit(i)}
                  aria-current={i === at && !s.done ? 'step' : undefined}
                  aria-label={t(s.done ? 'focus.setDone' : 'focus.setTodo', { n: i + 1 })}
                  className={cn(
                    'numeral-md grid size-11 cursor-pointer place-items-center rounded-pill text-base tabular-nums',
                    s.done
                      ? 'bg-(--set-phase) text-on-accent'
                      : i === at
                        ? 'text-ink shadow-[inset_0_0_0_2.5px_var(--set-phase)]'
                        : 'bg-surface-sunken text-ink-muted',
                  )}
                >
                  {s.done ? <Check size={18} strokeWidth={2.6} aria-hidden /> : i + 1}
                </button>
              </li>
            ))}
          </ol>
        </Card>
      ) : (
        <p className="body m-0 text-ink-muted">{t('focus.noSets')}</p>
      )}

      <div className="flex flex-wrap gap-2">
        {canTickAll && (
          <Button variant="secondary" onClick={onTickAll}>
            {t('notebook.allAsPlanned')}
          </Button>
        )}
        <Button variant="ghost" onClick={onReplace}>
          {t('notebook.replace')}
        </Button>
      </div>

      {next && (
        <button
          type="button"
          onClick={onGoNext}
          className="flex cursor-pointer flex-col items-start gap-0.5 rounded-lg bg-surface-sunken px-4 py-3 text-left"
        >
          <span className="caption text-ink-muted">{t('focus.next')}</span>
          <span className="label text-ink">{next.item.exercise.name}</span>
          {planLine(next.item, next.planned, t, locale) && (
            <span className="caption text-ink-muted">
              {planLine(next.item, next.planned, t, locale)}
            </span>
          )}
        </button>
      )}
    </section>
  );
}
