import { Minus, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ExerciseDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { formatKg, parseDecimal } from '@/shared/lib';
import { Button, IconButton, Sheet } from '@/shared/ui';
import { useLoadStep } from '../model/step';

/** The API takes weights up to 1000 kg and reps up to 50 a set. */
const LOAD_MAX = 1000;
const REPS_MAX = 50;

export interface SetValues {
  /** As typed: a comma in ru / kk. */
  load: string;
  reps: number;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exercise: Pick<
    ExerciseDto,
    'name' | 'equipment' | 'movements' | 'primaryMuscles' | 'bodyweightLoaded'
  >;
  /** Which set, from 0. */
  index: number;
  set: SetValues;
  /** The plan's weight and reps; null when the plan gives none (added exercise, free workout). */
  plan: { load: number | null; reps: number } | null;
  /** The set before it, when it is ticked: «Как прошлый». */
  previous: SetValues | null;
  /** The same set last time: «В прошлый раз». */
  last: { load: number; reps: number } | null;
  /**
   * Why it opened (task 061): a tick was refused for lack of a weight or of reps. The sheet says
   * so, puts the cursor there and does not finish without it.
   */
  ask?: 'load' | 'reps' | null;
  onDone: (values: SetValues) => void;
}

/**
 * The set's weight and reps, large, with − / + (SPEC app-v2 W4): the weight moves by the step of
 * the exercise and can be typed, the reps by one. «Как в плане», «Как прошлый» and «В прошлый
 * раз» fill both; «Готово» puts them in the set. The owner carries a new weight on (W5).
 */
export function EditSetSheet(props: Props) {
  const { t } = useTranslation();
  return (
    <Sheet
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t('editSet.title', { n: props.index + 1 })}
      description={props.exercise.name}
      closeLabel={t('week.close')}
    >
      {/* Mounted with the sheet, so every opening starts from the set as it is. */}
      {props.open && <Editor {...props} />}
    </Sheet>
  );
}

function Editor({ exercise, set, plan, previous, last, ask = null, onDone }: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const step = useLoadStep(exercise);
  const [load, setLoad] = useState(set.load);
  const [reps, setReps] = useState(set.reps);
  const plus = exercise.bodyweightLoaded ? '+' : '';
  const kg = (v: number) => `${plus && v > 0 ? plus : ''}${formatKg(v, locale)}`;
  const typed = load.trim() === '' ? null : parseDecimal(load);
  const value = typed === null || Number.isNaN(typed) ? null : typed;
  const loadRef = useRef<HTMLInputElement>(null);
  const moreRepsRef = useRef<HTMLButtonElement>(null);
  // The cursor goes to what is asked for; with a weight to type, the field is ready for it.
  useEffect(() => {
    if (ask === 'reps') moreRepsRef.current?.focus();
    else if (ask === 'load') loadRef.current?.focus();
  }, [ask]);
  // Pull-ups and dips: no weight is an answer of its own — an explicit 0.
  const noWeight = exercise.bodyweightLoaded && value === null;
  const missing = (ask === 'load' && value === null) || (ask === 'reps' && reps < 1);

  const stepLoad = (delta: number) => {
    const base = value ?? plan?.load ?? 0;
    // Back onto the step first, so 21,3 + 2,5 gives 22,5 and not 23,8.
    const next = Math.round((base + delta) / step) * step;
    setLoad(formatKg(Math.min(LOAD_MAX, Math.max(0, next)), locale));
  };
  const fill = (v: { load: number | string; reps: number }) => {
    setLoad(typeof v.load === 'number' ? formatKg(v.load, locale) : v.load);
    setReps(v.reps);
  };

  const quick = [
    plan &&
      plan.load !== null && {
        key: 'plan',
        label: t('editSet.asPlan', { w: kg(plan.load), r: plan.reps }),
        values: { load: plan.load, reps: plan.reps },
      },
    previous && {
      key: 'previous',
      label: t('editSet.asPrevious', {
        w: kg(parseDecimal(previous.load) || 0),
        r: previous.reps,
      }),
      values: previous,
    },
    last && {
      key: 'last',
      label: t('editSet.asLastTime', { w: kg(last.load), r: last.reps }),
      values: last,
    },
  ].filter((q) => q !== null && q !== false);

  return (
    <div className="flex flex-col gap-5">
      {ask && (
        <p role="alert" className="body m-0 font-medium text-ink">
          {ask === 'load' ? t('editSet.askLoad') : t('editSet.askReps')}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col items-center gap-2 rounded-lg bg-surface-sunken p-3">
          <label htmlFor="edit-set-load" className="caption text-ink-muted">
            {exercise.bodyweightLoaded ? t('editSet.addedLoad') : t('editSet.load')}
          </label>
          <input
            id="edit-set-load"
            ref={loadRef}
            inputMode="decimal"
            autoComplete="off"
            value={load}
            onChange={(e) => setLoad(e.target.value)}
            className="numeral-lg h-14 w-full min-w-0 rounded-md bg-surface text-center text-ink shadow-sm"
          />
          <div className="flex gap-2">
            <IconButton
              variant="raised"
              className="size-12"
              aria-label={t('editSet.less', { step: formatKg(step, locale) })}
              onClick={() => stepLoad(-step)}
              disabled={value !== null && value <= 0}
            >
              <Minus size={20} strokeWidth={2.4} aria-hidden />
            </IconButton>
            <IconButton
              variant="raised"
              className="size-12"
              aria-label={t('editSet.more', { step: formatKg(step, locale) })}
              onClick={() => stepLoad(step)}
              disabled={value !== null && value >= LOAD_MAX}
            >
              <Plus size={20} strokeWidth={2.4} aria-hidden />
            </IconButton>
          </div>
        </div>
        <div
          className="flex flex-col items-center gap-2 rounded-lg bg-surface-sunken p-3"
          role="group"
          aria-labelledby="edit-set-reps"
        >
          <span id="edit-set-reps" className="caption text-ink-muted">
            {t('editSet.reps')}
          </span>
          <output
            aria-live="polite"
            className="numeral-lg grid h-14 w-full place-items-center tabular-nums"
          >
            {reps}
          </output>
          <div className="flex gap-2">
            <IconButton
              variant="raised"
              className="size-12"
              aria-label={t('today.lessReps')}
              onClick={() => setReps((r) => Math.max(0, r - 1))}
              disabled={reps <= 0}
            >
              <Minus size={20} strokeWidth={2.4} aria-hidden />
            </IconButton>
            <IconButton
              ref={moreRepsRef}
              variant="raised"
              className="size-12"
              aria-label={t('today.moreReps')}
              onClick={() => setReps((r) => Math.min(REPS_MAX, r + 1))}
              disabled={reps >= REPS_MAX}
            >
              <Plus size={20} strokeWidth={2.4} aria-hidden />
            </IconButton>
          </div>
        </div>
      </div>

      {noWeight && (
        <Button variant="secondary" onClick={() => onDone({ load: formatKg(0, locale), reps })}>
          {t('editSet.noWeight')}
        </Button>
      )}

      {quick.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {quick.map((q) => (
            <Button key={q.key} variant="secondary" onClick={() => fill(q.values)}>
              {q.label}
            </Button>
          ))}
        </div>
      )}

      <Button
        variant="primary"
        size="lg"
        block
        disabled={(value === null && load.trim() !== '') || missing}
        onClick={() => onDone({ load: value === null ? '' : formatKg(value, locale), reps })}
      >
        {t('editSet.done')}
      </Button>
    </div>
  );
}
