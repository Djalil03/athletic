import { lastTime as lastOf, setsVerdict } from '@athletic/core';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, GripVertical, MoreHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Phase } from '@/entities/cycle';
import type { NotebookExercise, NotebookSet } from '@/entities/workout';
import { LowerHint, loweringFor, RollbackHint, SetRow, topOfRange } from '@/features/log-set';
import { RestClock } from '@/features/rest-timer';
import type { PlannedExerciseDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { cn, formatKg } from '@/shared/lib';
import { Badge, Button, Card, IconButton, Menu, MenuItem, MenuSeparator } from '@/shared/ui';

interface Props {
  item: NotebookExercise;
  /** Its slot's plan; null for an exercise added during the workout or a free workout. */
  planned: PlannedExerciseDto | null;
  phase: Phase;
  isFirst: boolean;
  isLast: boolean;
  /** The rest clock runs under this set (the last one ticked), if any. */
  restSince: { index: number; since: number } | null;
  onTick: (index: number) => void;
  onSetChange: (index: number, update: (s: NotebookSet) => NotebookSet) => void;
  /** The hint's "lower": these weights for the sets not ticked yet. */
  onLower: (load: string) => void;
  onAddSet: () => void;
  onRemoveLastSet: () => void;
  onReplace: () => void;
  onRemove: () => void;
  onRestore: () => void;
  onMove: (delta: -1 | 1) => void;
  /** The exercise card over the notebook (task 027). */
  onInfo: () => void;
}

/**
 * One exercise in the notebook (task 020, SPEC notebook T1–T4): what the plan says, a row per set
 * with "в прошлый раз" under it, "+ подход", the result so far ("по плану / недобор / сверх
 * плана"), the lowering hint of 012, and in "⋯" — replace, leave out, up, down. A drag handle for
 * pointer and touch; the keyboard way is "Выше / Ниже".
 */
export function NotebookExerciseCard({
  item,
  planned,
  phase,
  isFirst,
  isLast,
  restSince,
  onTick,
  onSetChange,
  onLower,
  onAddSet,
  onRemoveLastSet,
  onReplace,
  onRemove,
  onRestore,
  onMove,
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

  if (item.removed) {
    return (
      <li ref={setNodeRef} style={style}>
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

  // The plan applies to the planned exercise only (a replacement is done by eye).
  const plan = planned && item.exercise.id === planned.exercise.id ? planned : null;
  const hasReps = plan !== null && plan.repsMin !== null && plan.repsMin !== undefined;
  const reps = hasReps
    ? plan.repsMin === plan.repsMax
      ? String(plan.repsMin)
      : `${String(plan.repsMin)}–${String(plan.repsMax)}`
    : null;
  const unweighted =
    plan !== null &&
    item.exercise.bodyweightLoaded &&
    (plan.belowBodyweight || plan.prescribedLoad === 0);
  const load =
    plan &&
    plan.prescribedLoad !== null &&
    plan.prescribedLoad !== undefined &&
    !plan.needsOneRepMax
      ? unweighted
        ? t('today.unweighted')
        : `${item.exercise.bodyweightLoaded ? '+' : ''}${formatKg(plan.prescribedLoad, locale)} ${t('today.kg')}`
      : null;
  const planLine = [
    reps ? `${String(plan!.sets)} × ${reps}` : null,
    load,
    plan && plan.percent !== null && plan.percent !== undefined && !plan.needsOneRepMax
      ? t('today.percentOf1rm', { p: Math.round(plan.percent * 100) })
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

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
  const hintOf = (index: number) => {
    const last = item.lastTime ? lastOf(item.lastTime.sets, index) : null;
    return last
      ? t('notebook.lastTime', {
          load: `${item.exercise.bodyweightLoaded && last.load > 0 ? '+' : ''}${formatKg(last.load, locale)}`,
          reps: last.reps,
        })
      : null;
  };

  return (
    <li ref={setNodeRef} style={style} className={cn(isDragging && 'relative z-10')}>
      <Card tone="raised" className={cn('flex flex-col gap-4', isDragging && 'shadow-lg')}>
        <header className="flex items-start gap-2">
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
          <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1.5">
            <h3 className="heading m-0">
              {/* The name opens the card: how it is done, my history (task 027). */}
              <button
                type="button"
                onClick={onInfo}
                aria-haspopup="dialog"
                className="cursor-pointer text-left underline decoration-line-strong decoration-1 underline-offset-4 hover:decoration-ink"
              >
                {name}
              </button>
            </h3>
            {planLine && <span className="body-sm text-ink-muted">{planLine}</span>}
            <span className="flex flex-wrap items-center gap-2">
              {planned?.modifiers?.pause && (
                <Badge>{t('today.pause', { s: planned.modifiers.pause.seconds })}</Badge>
              )}
              {verdictText && (
                <span className="caption inline-flex items-center gap-1 text-ink-muted">
                  {verdictText}
                  {top?.kind === 'top' && (
                    <Check size={14} strokeWidth={2.4} aria-hidden className="text-success" />
                  )}
                </span>
              )}
            </span>
          </div>
          <Menu
            trigger={
              <IconButton variant="secondary" aria-label={t('notebook.exerciseMenu', { name })}>
                <MoreHorizontal size={20} strokeWidth={2.2} aria-hidden />
              </IconButton>
            }
          >
            <MenuItem onSelect={onReplace}>{t('notebook.replace')}</MenuItem>
            <MenuItem onSelect={onRemove}>{t('notebook.remove')}</MenuItem>
            {item.sets.length > 0 && (
              <MenuItem onSelect={onRemoveLastSet}>{t('notebook.removeSet')}</MenuItem>
            )}
            <MenuSeparator />
            {!isFirst && <MenuItem onSelect={() => onMove(-1)}>{t('notebook.up')}</MenuItem>}
            {!isLast && <MenuItem onSelect={() => onMove(1)}>{t('notebook.down')}</MenuItem>}
          </Menu>
        </header>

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
              kg={`${item.exercise.bodyweightLoaded ? '+' : ''}${formatKg(plan.pendingRollback, locale)}`}
              onDecided={(load) => {
                setRollbackAnswered(true);
                onLower(formatKg(load.load, locale));
              }}
            />
          )}

        <div>
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {item.sets.map((s, i) => (
              <SetRow
                key={i}
                index={i}
                set={s}
                phase={phase}
                planned={
                  plan && !unweighted && !plan.needsOneRepMax ? (plan.prescribedLoad ?? null) : null
                }
                lowered={lowered.has(i)}
                requireLoad={Boolean(plan?.pickWeight)}
                hint={hintOf(i)}
                footer={restSince?.index === i ? <RestClock since={restSince.since} /> : null}
                onToggle={() => onTick(i)}
                // The row edits weight, reps and the tick; the rest stays with the set.
                onChange={(update) => onSetChange(i, (s) => ({ ...s, ...update(s) }))}
              />
            ))}
          </ol>
          {/* Always in the tree (and empty, without a gap), so the hint is announced when it appears. */}
          <div aria-live="polite">
            {lowerTo !== null && (
              <div className="mt-4">
                <LowerHint
                  kg={`${item.exercise.bodyweightLoaded ? '+' : ''}${formatKg(lowerTo, locale)}`}
                  onLower={() => {
                    setLowered(new Set(item.sets.flatMap((s, i) => (s.done ? [] : [i]))));
                    onLower(formatKg(lowerTo, locale));
                    setHintClosed(true);
                  }}
                  onDismiss={() => setHintClosed(true)}
                />
              </div>
            )}
          </div>
        </div>

        <Button variant="ghost" className="self-start" onClick={onAddSet}>
          {t('notebook.addSet')}
        </Button>
      </Card>
    </li>
  );
}
