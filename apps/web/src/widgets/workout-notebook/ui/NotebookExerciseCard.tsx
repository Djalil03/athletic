import { lastTime as lastOf, setsVerdict } from '@athletic/core';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, ChevronDown, GripVertical, Info } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { Phase } from '@/entities/cycle';
import {
  isComplete,
  progressOf,
  setsLine,
  type NotebookExercise,
  type NotebookSet,
} from '@/entities/workout';
import { LowerHint, loweringFor, RollbackHint, topOfRange } from '@/features/log-set';
import type { PlannedExerciseDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { cn, formatKg, parseDecimal } from '@/shared/lib';
import { Badge, Button, Card, IconButton } from '@/shared/ui';
import { isUnweighted, kgOf, planFor, planLine as planLineOf } from '../lib/plan';
import { ExerciseMenu, type ExerciseMenuActions } from './ExerciseMenu';

interface Props {
  item: NotebookExercise;
  /** Its slot's plan; null for an exercise added during the workout or a free workout. */
  planned: PlannedExerciseDto | null;
  phase: Phase;
  isFirst: boolean;
  isLast: boolean;
  /** The exercise to do now: outlined. */
  current: boolean;
  /** The table is shown (the current one, or opened by its name). */
  expanded: boolean;
  /** A record so far (W8): its 1RM estimate; null with none. */
  record: number | null;
  /** The rest target of this exercise, seconds (its «⋯»). */
  restTarget: number;
  onToggleExpanded: () => void;
  onTick: (index: number) => void;
  /** A warm-up set ticked or not (W6). */
  onTickWarmup: (index: number) => void;
  /** «Всё по плану»: every set not ticked yet, as planned. */
  onTickAll: () => void;
  /** A number of the table tapped: the edit sheet for this set. */
  onEdit: (index: number) => void;
  /** The hint's "lower": these weights for the sets not ticked yet. */
  onLower: (load: string) => void;
  /** «⋯»: replace, leave out, sets, the rest target, up / down. */
  actions: ExerciseMenuActions;
  onRestore: () => void;
  /** The exercise card over the notebook (task 027). */
  onInfo: () => void;
}

/**
 * One exercise in «Обзор» (task 049, SPEC app-v2 W2): the name opens and closes it, «i» — the
 * exercise card, «2/3» or ✓. Open, a table «№ · прошлый раз · кг · повт. · ✓» whose numbers open
 * the edit sheet, the hints of 012 / 036 above it, the result so far and «Всё по плану» below.
 * Closed, a line: what was done, or «в прошлый раз …». A drag handle for pointer and touch; the
 * keyboard way is "Выше / Ниже" in "⋯".
 */
export function NotebookExerciseCard({
  item,
  planned,
  phase,
  isFirst,
  isLast,
  current,
  expanded,
  record,
  restTarget,
  onToggleExpanded,
  onTick,
  onTickWarmup,
  onTickAll,
  onEdit,
  onLower,
  actions,
  onRestore,
  onInfo,
}: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.key });
  const [hintClosed, setHintClosed] = useState(false);
  const [lowered, setLowered] = useState<ReadonlySet<number>>(new Set());
  // «Снизить до … кг?» answered here: the plan comes again without it.
  const [rollbackAnswered, setRollbackAnswered] = useState(false);
  const name = item.exercise.name;
  const style = { transform: CSS.Translate.toString(transform), transition };
  const tableId = `sets-${item.key}`;

  if (item.removed) {
    return (
      <li ref={setNodeRef} style={style} id={`ex-${item.key}`}>
        <Card tone="flat" className="flex items-center justify-between gap-3 py-3">
          <span className="flex min-w-0 flex-col">
            <span className="label truncate text-ink-muted line-through">{name}</span>
            <span className="caption text-ink-muted">{t('notebook.removed')}</span>
          </span>
          <Button variant="secondary" onClick={onRestore}>
            {t('notebook.restore')}
          </Button>
        </Card>
      </li>
    );
  }

  const plan = planFor(item, planned);
  const hasReps = plan !== null && plan.repsMin !== null && plan.repsMin !== undefined;
  const unweighted = isUnweighted(item, plan);
  const plus = (v: number) => `${item.exercise.bodyweightLoaded && v > 0 ? '+' : ''}`;
  const kg = (v: number) => kgOf(item, v, locale);
  const planLine = planLineOf(item, planned, t, locale);

  // Double progression: how far from the top of the range (task 036); otherwise the plan's verdict.
  const top =
    hasReps && plan.weightRule === 'double'
      ? topOfRange({ sets: plan.sets, repsMax: plan.repsMax ?? plan.repsMin! }, item.sets)
      : null;
  const verdict =
    hasReps && plan.weightRule !== 'double'
      ? setsVerdict(
          { sets: plan.sets, repsMin: plan.repsMin!, repsMax: plan.repsMax ?? plan.repsMin! },
          item.sets,
        )
      : null;
  const verdictText =
    top?.kind === 'short'
      ? t('notebook.toTop', { n: top.reps })
      : top?.kind === 'top'
        ? t('notebook.atTop')
        : verdict?.kind === 'short'
          ? t('notebook.short', { n: verdict.reps })
          : verdict?.kind === 'over'
            ? t('notebook.over', { n: verdict.reps })
            : verdict
              ? t('notebook.plan')
              : null;

  const lowerTo =
    hintClosed || !planned
      ? null
      : loweringFor(planned, { exerciseId: item.exercise.id, sets: item.sets });
  const lastAt = (index: number) => (item.lastTime ? lastOf(item.lastTime.sets, index) : null);
  const lastLine = (() => {
    const sets = item.lastTime?.sets ?? [];
    if (sets.length === 0) return null;
    const same = sets.every((s) => s.load === sets[0].load && s.reps === sets[0].reps);
    return same
      ? t('notebook.lastTimeAll', {
          sets: sets.length,
          load: kg(sets[0].load),
          reps: sets[0].reps,
        })
      : t('notebook.lastTime', { load: kg(sets[0].load), reps: sets[0].reps });
  })();

  const { done, total } = progressOf(item);
  const complete = isComplete(item);
  // A weight to pick (036): «Всё по плану» needs one in every set left.
  const requireLoad = Boolean(plan?.pickWeight);
  const missingLoad = (s: NotebookSet) => requireLoad && !s.done && s.load.trim() === '';
  const canTickAll = item.sets.some((s) => !s.done) && !item.sets.some(missingLoad);
  const plannedLoad =
    plan && !unweighted && !plan.needsOneRepMax ? (plan.prescribedLoad ?? null) : null;

  return (
    <li
      ref={setNodeRef}
      style={{ ...style, '--set-phase': `var(--phase-${phase})` } as CSSProperties}
      id={`ex-${item.key}`}
      className={cn('scroll-mt-4', isDragging && 'relative z-10')}
    >
      <Card
        tone="raised"
        className={cn(
          'flex flex-col gap-3',
          current && 'shadow-[0_0_0_2px_var(--accent),var(--shadow-md)]',
          isDragging && 'shadow-lg',
        )}
      >
        <header className="flex items-center gap-1">
          <button
            type="button"
            ref={setActivatorNodeRef}
            aria-label={t('notebook.drag', { name })}
            className="-ml-2 grid size-10 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-ink-muted hover:bg-surface-sunken active:cursor-grabbing"
            {...attributes}
            {...listeners}
            // Pointer and touch only; the keyboard way is "Выше / Ниже" in the menu.
            tabIndex={-1}
          >
            <GripVertical size={20} strokeWidth={2.2} aria-hidden />
          </button>
          <h2 className="heading m-0 min-w-0 flex-1">
            <button
              type="button"
              onClick={onToggleExpanded}
              aria-expanded={expanded}
              aria-controls={expanded ? tableId : undefined}
              className="block min-h-10 w-full cursor-pointer py-1.5 text-left"
            >
              {/* Inline, so a long name wraps over the whole width and the chevron follows it. */}
              {name}
              <ChevronDown
                size={18}
                strokeWidth={2.4}
                aria-hidden
                className={cn(
                  'ml-1 inline-block align-[-3px] text-ink-muted transition-transform duration-(--duration-fast)',
                  expanded && 'rotate-180',
                )}
              />
            </button>
          </h2>
          <IconButton aria-label={t('notebook.info', { name })} onClick={onInfo}>
            <Info size={20} strokeWidth={2.2} aria-hidden />
          </IconButton>
          {complete ? (
            <span
              className="grid size-8 shrink-0 place-items-center rounded-pill bg-(--set-phase) text-on-accent"
              role="img"
              aria-label={t('notebook.exerciseDone')}
            >
              <Check size={16} strokeWidth={2.6} aria-hidden />
            </span>
          ) : (
            total > 0 && (
              <span
                className="caption shrink-0 px-1 text-ink-muted tabular-nums"
                aria-label={t('notebook.progressLabel', { done, total })}
              >
                {t('notebook.progress', { done, total })}
              </span>
            )
          )}
          <ExerciseMenu
            name={name}
            hasSets={item.sets.length > 0}
            isFirst={isFirst}
            isLast={isLast}
            restTarget={restTarget}
            actions={actions}
          />
        </header>

        {record !== null && (
          <span className="-mt-2 flex">
            <Badge tone="accent">{t('notebook.record')}</Badge>
          </span>
        )}

        {!expanded ? (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <span className="flex min-w-0 flex-col gap-0.5">
              {done > 0 ? (
                <span className="body-sm text-ink">
                  {setsLine(item, locale)}
                  {verdictText && <span className="text-ink-muted"> · {verdictText}</span>}
                </span>
              ) : (
                <span className="body-sm text-ink-muted">{lastLine ?? planLine}</span>
              )}
            </span>
            {canTickAll && (
              <Button variant="secondary" onClick={onTickAll}>
                {t('notebook.allAsPlanned')}
              </Button>
            )}
          </div>
        ) : (
          <>
            {(planLine || planned?.modifiers?.pause) && (
              <span className="flex flex-wrap items-center gap-2">
                {planLine && <span className="body-sm text-ink-muted">{planLine}</span>}
                {planned?.modifiers?.pause && (
                  <Badge>{t('today.pause', { s: planned.modifiers.pause.seconds })}</Badge>
                )}
              </span>
            )}

            {/* No weight for this exercise yet: pick one (task 036, SPEC programs 3). */}
            {plan?.pickWeight && (
              <Card tone="flat" className="body-sm py-3">
                {t('notebook.pickWeight', { n: plan.pickWeight.targetReps })}
              </Card>
            )}
            {plan?.pendingRollback !== null &&
              plan?.pendingRollback !== undefined &&
              plan.weightRule &&
              !rollbackAnswered && (
                <RollbackHint
                  slotId={plan.sessionExerciseId}
                  rule={plan.weightRule}
                  repsMin={plan.repsMin ?? 0}
                  kg={kg(plan.pendingRollback)}
                  onDecided={(l) => {
                    setRollbackAnswered(true);
                    onLower(formatKg(l.load, locale));
                  }}
                />
              )}
            {/* Always in the tree (and empty), so the hint is announced when it appears. */}
            <div aria-live="polite">
              {lowerTo !== null && (
                <LowerHint
                  kg={kg(lowerTo)}
                  onLower={() => {
                    setLowered(new Set(item.sets.flatMap((s, i) => (s.done ? [] : [i]))));
                    onLower(formatKg(lowerTo, locale));
                    setHintClosed(true);
                  }}
                  onDismiss={() => setHintClosed(true)}
                />
              )}
            </div>

            {(item.sets.length > 0 || (item.warmup?.length ?? 0) > 0) && (
              <table id={tableId} className="w-full border-separate border-spacing-y-1">
                <caption className="sr-only">{t('notebook.setsOf', { name })}</caption>
                <thead>
                  <tr className="caption text-ink-muted">
                    <th scope="col" className="w-7 text-left font-normal">
                      {t('notebook.colNumber')}
                    </th>
                    <th scope="col" className="text-left font-normal">
                      {t('notebook.colLast')}
                    </th>
                    <th scope="col" className="w-18 font-normal">
                      {item.exercise.bodyweightLoaded ? t('notebook.colAdded') : t('today.kg')}
                    </th>
                    <th scope="col" className="w-14 font-normal">
                      {t('notebook.colReps')}
                    </th>
                    <th scope="col" className="w-13 font-normal">
                      <span className="sr-only">{t('notebook.colDone')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {/* The warm-up first, paler, with its own tick (W6). */}
                  {(item.warmup ?? []).map((w, i) => (
                    <tr key={`w${String(i)}`} className="text-ink-muted">
                      <td className="label">
                        <abbr title={t('notebook.warmup')} className="no-underline">
                          {t('notebook.warmupShort')}
                        </abbr>
                      </td>
                      {/* Told as the warm-up, so the percent is not read as last time (058). */}
                      <td className="caption">
                        {t('notebook.warmupPercent', { percent: w.percent })}
                      </td>
                      <td className="body-sm text-center tabular-nums">
                        {kg(parseDecimal(w.load) || 0)}
                      </td>
                      <td className="body-sm text-center tabular-nums">{w.reps}</td>
                      <td className="text-right">
                        <button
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
                            'ml-auto grid size-10 cursor-pointer place-items-center rounded-pill shadow-[inset_0_0_0_2px_var(--line-strong)]',
                            w.done ? 'bg-surface-sunken text-ink' : 'text-transparent',
                          )}
                        >
                          <Check size={18} strokeWidth={2.4} aria-hidden />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {item.sets.map((s, i) => {
                    const last = lastAt(i);
                    const typed = s.load.trim() === '' ? null : parseDecimal(s.load);
                    const below =
                      plannedLoad !== null && typed !== null && typed < plannedLoad && !s.done;
                    const n = i + 1;
                    return (
                      <tr key={i} className={cn(s.done && 'text-ink-muted')}>
                        <td className="numeral-md text-base text-ink-muted">{n}</td>
                        <td className="caption text-ink-muted">
                          {last ? `${kg(last.load)} × ${String(last.reps)}` : '—'}
                        </td>
                        <td className="text-center">
                          <button
                            type="button"
                            onClick={() => onEdit(i)}
                            aria-haspopup="dialog"
                            aria-label={t('notebook.editLoad', {
                              n,
                              value: s.load.trim() === '' ? '—' : s.load,
                            })}
                            className={cn(
                              'numeral-md h-11 w-full min-w-14 cursor-pointer rounded-md bg-surface-sunken px-1 text-base text-ink tabular-nums hover:shadow-[inset_0_0_0_1px_var(--line)]',
                              lowered.has(i) &&
                                'motion-safe:animate-[load-drop_var(--duration-base)_ease-out]',
                              below && 'shadow-[inset_0_0_0_1px_var(--line-strong)]',
                            )}
                          >
                            {s.load.trim() === '' ? '—' : `${plus(typed ?? 0)}${s.load}`}
                          </button>
                        </td>
                        <td className="text-center">
                          <button
                            type="button"
                            onClick={() => onEdit(i)}
                            aria-haspopup="dialog"
                            aria-label={t('notebook.editReps', { n, value: s.reps })}
                            className="numeral-md h-11 w-full min-w-11 cursor-pointer rounded-md bg-surface-sunken px-1 text-base text-ink tabular-nums hover:shadow-[inset_0_0_0_1px_var(--line)]"
                          >
                            {s.reps}
                          </button>
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={s.done}
                            aria-label={t('today.set', { n })}
                            disabled={missingLoad(s)}
                            onClick={() => onTick(i)}
                            className={cn(
                              'grid size-12 cursor-pointer place-items-center rounded-pill shadow-[inset_0_0_0_2.5px_var(--set-phase)] transition-colors duration-(--duration-fast) disabled:cursor-not-allowed disabled:opacity-40',
                              s.done
                                ? 'bg-(--set-phase) text-on-accent motion-safe:animate-[set-spring_var(--duration-base)_cubic-bezier(0.3,1.6,0.5,1)]'
                                : 'text-transparent',
                            )}
                          >
                            <Check size={22} strokeWidth={2.4} aria-hidden />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="caption inline-flex items-center gap-1 text-ink-muted">
                {verdictText}
                {top?.kind === 'top' && (
                  <Check size={14} strokeWidth={2.4} aria-hidden className="text-success" />
                )}
              </span>
              <span className="flex flex-wrap gap-2">
                <Button variant="ghost" onClick={actions.onAddSet}>
                  {t('notebook.addSet')}
                </Button>
                {canTickAll && (
                  <Button variant="secondary" onClick={onTickAll}>
                    {t('notebook.allAsPlanned')}
                  </Button>
                )}
              </span>
            </div>
          </>
        )}
      </Card>
    </li>
  );
}
